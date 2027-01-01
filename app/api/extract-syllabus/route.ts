import { createClient } from '@/lib/supabase/server'
import { GoogleGenAI, Type, type Schema } from '@google/genai'
import { extractText } from 'unpdf'
import { scrapeSyllabusFromText } from '@/lib/domain/syllabus-pdf-scraper'
import type {
  DifficultyLevel,
  ExtractedSubject,
  ExtractedSyllabusResponse,
  PriorityLevel,
  SubjectType,
  SupportedSubjectIcon,
} from '@/lib/types/syllabus-extractor'

export const runtime = 'nodejs'
export const maxDuration = 60

const MAX_PDF_BYTES = 15 * 1024 * 1024 // 15 MB
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000 // 10 minutes
const RATE_LIMIT_MAX_REQUESTS = 10

// Simple per-user sliding-window rate limiter to protect PDF extraction & Gemini quota
const extractionTimestampsByUser = new Map<string, number[]>()

function checkRateLimit(userId: string): { allowed: boolean; retryAfterSecs?: number } {
  const now = Date.now()
  const recent = (extractionTimestampsByUser.get(userId) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  )
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0]
    const retryAfterSecs = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000))
    extractionTimestampsByUser.set(userId, recent)
    return { allowed: false, retryAfterSecs }
  }
  recent.push(now)
  extractionTimestampsByUser.set(userId, recent)
  return { allowed: true }
}

const EXTRACTION_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
] as const

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err)
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  )
}

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err)
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } }
    if (parsed?.error?.code === 503 || parsed?.error?.status === 'UNAVAILABLE') {
      return 'Gemini is temporarily experiencing high demand. Please try uploading again in a few seconds.'
    }
    if (parsed?.error?.code === 429 || parsed?.error?.status === 'RESOURCE_EXHAUSTED') {
      return 'Gemini API rate limit reached. Please wait a moment and try again.'
    }
    if (parsed?.error?.message) {
      return parsed.error.message
    }
  } catch {
    // Not JSON; fall through
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'Gemini is temporarily experiencing high demand. Please try uploading again in a few seconds.'
  }
  return raw || 'Failed to extract syllabus from PDF.'
}

const SUBJECT_PALETTE = [
  '#2563EB', // Sapphire Blue
  '#0D9488', // Deep Teal
  '#0284C7', // Cerulean
  '#059669', // Rich Emerald
  '#D97706', // Amber
  '#E11D48', // Rose
  '#7C3AED', // Violet
  '#475569', // Slate
]

const VALID_ICONS: SupportedSubjectIcon[] = [
  'BookOpen',
  'Calculator',
  'Cpu',
  'Binary',
  'Gauge',
  'FlaskConical',
  'Microscope',
  'Zap',
]

const SYLLABUS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    subjects: {
      type: Type.ARRAY,
      description: 'All subjects/courses found in the syllabus PDF.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Full subject or course name (e.g., "Engineering Mathematics III").',
          },
          code: {
            type: Type.STRING,
            description: 'Course code if present (e.g., "MAT201R01"), otherwise a short 3-6 char uppercase code derived from the subject name.',
          },
          subject_type: {
            type: Type.STRING,
            enum: ['theory', 'lab'],
            description: 'Whether this subject is a theory course or a laboratory/practical course.',
          },
          icon: {
            type: Type.STRING,
            enum: VALID_ICONS,
            description: 'Most fitting Lucide icon name for this subject.',
          },
          units: {
            type: Type.ARRAY,
            description: 'Ordered chapters, modules, or units belonging to this subject.',
            items: {
              type: Type.OBJECT,
              properties: {
                name: {
                  type: Type.STRING,
                  description: 'Unit or chapter title (e.g., "UNIT I – Laplace Transforms" or "Chapter 1: Kinematics").',
                },
                topics: {
                  type: Type.ARRAY,
                  description: 'Individual study topics inside this unit/chapter.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: {
                        type: Type.STRING,
                        description: 'Concise, clear topic name suitable for a study checklist item.',
                      },
                      difficulty: {
                        type: Type.STRING,
                        enum: ['easy', 'medium', 'hard'],
                      },
                      priority: {
                        type: Type.STRING,
                        enum: ['low', 'medium', 'high'],
                      },
                    },
                    required: ['name', 'difficulty', 'priority'],
                  },
                },
              },
              required: ['name', 'topics'],
            },
          },
        },
        required: ['name', 'code', 'subject_type', 'icon', 'units'],
      },
    },
  },
  required: ['subjects'],
}

const EXTRACTION_PROMPT = `You are an expert academic curriculum parser for StudyOS.
Analyze the attached syllabus PDF and extract its complete academic structure segregated cleanly into:
1. Subjects (courses)
2. Units / Chapters / Modules under each subject (in syllabus order)
3. Individual study Topics under each unit/chapter

Rules:
- If the PDF contains multiple subjects (e.g., a full semester or degree syllabus), separate each subject cleanly into its own entry in the "subjects" array.
- If the PDF contains a single subject, return a single entry in "subjects".
- Preserve unit/chapter numbering and titles cleanly (e.g., "UNIT I – Laplace Transforms" or "Chapter 1 – Introduction").
- Break long comma-separated or semicolon-separated syllabus paragraphs into individual, actionable checklist topics so a student can check them off one by one.
- Exclude non-syllabus metadata like textbook bibliographies, reference lists, grading rubrics, CO-PO mapping tables, or attendance policies unless there are no other topics.
- For lab/practical courses, set subject_type to "lab" and list each experiment as a topic inside an appropriate unit (e.g., "List of Experiments").
- Assign realistic difficulty ("easy" | "medium" | "hard") and priority ("low" | "medium" | "high") to every topic.
- Pick the best matching icon from: BookOpen, Calculator, Cpu, Binary, Gauge, FlaskConical, Microscope, Zap.
- Every subject must have at least one unit, and every unit must have at least one topic.`

function normalizeDifficulty(val: unknown): DifficultyLevel {
  if (val === 'easy' || val === 'medium' || val === 'hard') return val
  return 'medium'
}

function normalizePriority(val: unknown): PriorityLevel {
  if (val === 'low' || val === 'medium' || val === 'high') return val
  return 'medium'
}

function normalizeSubjectType(val: unknown): SubjectType {
  return val === 'lab' ? 'lab' : 'theory'
}

function normalizeIcon(val: unknown): SupportedSubjectIcon {
  if (typeof val === 'string' && (VALID_ICONS as string[]).includes(val)) {
    return val as SupportedSubjectIcon
  }
  return 'BookOpen'
}

function deriveFallbackCode(name: string, index: number): string {
  const letters = name
    .replace(/[^a-zA-Z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 4)
  return `${letters || 'SUBJ'}${101 + index}`
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate user
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return Response.json({ error: 'Not authenticated. Please sign in first.' }, { status: 401 })
    }

    // 1b. Rate limit per user
    const rate = checkRateLimit(user.id)
    if (!rate.allowed) {
      return Response.json(
        {
          error: `Too many syllabus uploads. Please try again in ${Math.ceil((rate.retryAfterSecs || 60) / 60)} minute(s).`,
        },
        { status: 429 }
      )
    }

    // 2. Parse multipart form data and validate PDF
    const formData = await request.formData()
    const file = formData.get('file')

    if (!(file instanceof File)) {
      return Response.json({ error: 'Please upload a PDF file.' }, { status: 400 })
    }

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      return Response.json(
        { error: 'Only PDF files (.pdf) are supported.' },
        { status: 400 }
      )
    }

    if (file.size === 0) {
      return Response.json({ error: 'The uploaded PDF file is empty.' }, { status: 400 })
    }

    if (file.size > MAX_PDF_BYTES) {
      return Response.json(
        { error: 'PDF file is too large. Please upload a file under 15 MB.' },
        { status: 400 }
      )
    }

    const arrayBuffer = await file.arrayBuffer()

    // Verify actual PDF magic bytes ("%PDF-") instead of trusting client MIME/extension
    const headerBytes = new Uint8Array(arrayBuffer.slice(0, 5))
    const isPdfSignature =
      headerBytes.length === 5 &&
      headerBytes[0] === 0x25 && // %
      headerBytes[1] === 0x50 && // P
      headerBytes[2] === 0x44 && // D
      headerBytes[3] === 0x46 && // F
      headerBytes[4] === 0x2d    // -

    if (!isPdfSignature) {
      return Response.json(
        { error: 'Invalid PDF file signature. Please upload a genuine PDF document.' },
        { status: 400 }
      )
    }

    const fallbackSubjectName = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim()

    // 3. Stage 1 (Primary): Local deterministic PDF text scraping — instant, zero API errors
    try {
      const { text } = await extractText(new Uint8Array(arrayBuffer.slice(0)), {
        mergePages: true,
      })
      const rawText = Array.isArray(text) ? text.join('\n') : String(text || '')
      if (rawText.trim().length > 30) {
        const scrapedSubjects = scrapeSyllabusFromText(rawText, fallbackSubjectName)
        if (scrapedSubjects.length > 0) {
          const result: ExtractedSyllabusResponse = { subjects: scrapedSubjects }
          return Response.json(result)
        }
      }
    } catch (scrapeErr) {
      console.warn('Local PDF scraper could not parse document, falling back to Gemini:', scrapeErr)
    }

    // 4. Stage 2 (Fallback for scanned/image-only PDFs): Gemini native PDF extraction
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return Response.json(
        {
          error:
            'Could not extract selectable text from this PDF, and GEMINI_API_KEY is not configured for OCR fallback.',
        },
        { status: 422 }
      )
    }

    const base64Pdf = Buffer.from(arrayBuffer).toString('base64')

    const ai = new GoogleGenAI({ apiKey })

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null
    let lastError: unknown = null

    // Try prioritized models with a short backoff on transient 503/429 spikes
    for (let i = 0; i < EXTRACTION_MODELS.length; i++) {
      const model = EXTRACTION_MODELS[i]
      try {
        response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: 'application/pdf',
                    data: base64Pdf,
                  },
                },
                { text: EXTRACTION_PROMPT },
              ],
            },
          ],
          config: {
            temperature: 0.2,
            maxOutputTokens: 16384,
            responseMimeType: 'application/json',
            responseSchema: SYLLABUS_RESPONSE_SCHEMA,
          },
        })
        break
      } catch (err: unknown) {
        lastError = err
        console.warn(`Syllabus extraction failed on ${model}:`, err)
        if (!isTransientGeminiError(err)) {
          // If it's a non-transient error (e.g., invalid API key), stop immediately
          throw err
        }
        // Brief pause before trying the next fallback model
        if (i < EXTRACTION_MODELS.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 1200))
        }
      }
    }

    if (!response) {
      throw lastError || new Error('All Gemini models are temporarily unavailable.')
    }

    const rawText = response.text?.trim()
    if (!rawText) {
      return Response.json(
        { error: 'Could not extract any syllabus content from this PDF.' },
        { status: 422 }
      )
    }

    const parsed = JSON.parse(rawText) as { subjects?: Array<Record<string, unknown>> }
    const rawSubjects = Array.isArray(parsed.subjects) ? parsed.subjects : []

    // 5. Sanitize & normalize into StudyOS format
    const subjects: ExtractedSubject[] = rawSubjects
      .map((rawSub, subIdx): ExtractedSubject | null => {
        const name = typeof rawSub.name === 'string' ? rawSub.name.trim() : ''
        if (!name) return null

        const code =
          typeof rawSub.code === 'string' && rawSub.code.trim()
            ? rawSub.code.trim().toUpperCase().slice(0, 20)
            : deriveFallbackCode(name, subIdx)

        const rawUnits = Array.isArray(rawSub.units)
          ? (rawSub.units as Array<Record<string, unknown>>)
          : []

        const units = rawUnits
          .map((rawUnit, unitIdx) => {
            const unitName =
              typeof rawUnit.name === 'string' && rawUnit.name.trim()
                ? rawUnit.name.trim()
                : `Unit ${unitIdx + 1}`

            const rawTopics = Array.isArray(rawUnit.topics)
              ? (rawUnit.topics as Array<Record<string, unknown>>)
              : []

            const seenTopics = new Set<string>()
            const topics = rawTopics
              .map((rawTopic) => {
                const topicName =
                  typeof rawTopic.name === 'string' ? rawTopic.name.trim() : ''
                if (!topicName) return null
                const key = topicName.toLowerCase()
                if (seenTopics.has(key)) return null
                seenTopics.add(key)
                return {
                  name: topicName,
                  difficulty: normalizeDifficulty(rawTopic.difficulty),
                  priority: normalizePriority(rawTopic.priority),
                  selected: true,
                }
              })
              .filter((t): t is NonNullable<typeof t> => t !== null)

            if (topics.length === 0) return null

            return {
              name: unitName,
              order_index: unitIdx,
              topics,
            }
          })
          .filter((u): u is NonNullable<typeof u> => u !== null)

        if (units.length === 0) return null

        return {
          name,
          code,
          color: SUBJECT_PALETTE[subIdx % SUBJECT_PALETTE.length],
          icon: normalizeIcon(rawSub.icon),
          subject_type: normalizeSubjectType(rawSub.subject_type),
          selected: true,
          units,
        }
      })
      .filter((s): s is ExtractedSubject => s !== null)

    if (subjects.length === 0) {
      return Response.json(
        {
          error:
            'No subjects, chapters, or topics were detected in this PDF. Please check that the file is a syllabus document.',
        },
        { status: 422 }
      )
    }

    const result: ExtractedSyllabusResponse = { subjects }
    return Response.json(result)
  } catch (err: unknown) {
    console.error('Syllabus PDF extraction error:', err)
    const status = isTransientGeminiError(err) ? 503 : 500
    return Response.json({ error: formatFriendlyError(err) }, { status })
  }
}
