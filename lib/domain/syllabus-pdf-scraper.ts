import type {
  DifficultyLevel,
  ExtractedSubject,
  ExtractedTopic,
  ExtractedUnit,
  PriorityLevel,
  SubjectType,
  SupportedSubjectIcon,
} from '@/lib/types/syllabus-extractor'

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

// ── Pattern Matchers ──────────────────────────────────────────────────────────

// Matches: "Subject: ENGINEERING MATHEMATICS – IV", "Course Title: ...", "Course Name: ..."
const EXPLICIT_SUBJECT_RE =
  /^(?:subject|course(?:\s+(?:name|title))?)\s*[:\-–—]\s*(.+)$/i

// Matches leading course code lines: "EEE102 - Electromagnetic Field Theory" or "MAT201R01: Engg Math"
const CODED_SUBJECT_RE =
  /^([A-Z]{2,5}\d{2,4}[A-Z0-9]{0,4})\s*[:\-–—]\s*(.{3,100})$/

// Matches: "Unit I: ...", "UNIT 1 - ...", "Chapter 2: ...", "Module III – ...", "Section 1: ..."
const CHAPTER_HEADER_RE =
  /^(?:unit|chapter|module|section|part)\s+([ivxlcdm]+|\d+)\s*(?:[:\-–—.]\s*(.*))?$/i

// Lines to ignore (metadata, credits, page footers, bibliographies)
const IGNORE_LINE_RE =
  /^(?:total\s+credits?|credits?|l\s*[-–]\s*t\s*[-–]\s*p|ltp|hours?\s*[:\-]|page\s+\d+(?:\s+of\s+\d+)?|[-_=—–]{3,}|\d+)$/i

// Sections after a syllabus that should stop topic collection for the current subject
const STOP_SECTION_RE =
  /^(?:text\s*books?|reference\s*books?|references|bibliography|course\s+outcomes?|learning\s+outcomes?|assessment|grading|evaluation\s+scheme)\s*:?\s*$/i

// ── Helpers ───────────────────────────────────────────────────────────────────

function cleanLine(raw: string): string {
  return raw
    .replace(/\uFFFD/g, '-') // Replace OCR/PDF replacement char (e.g. BenderSchmidt -> Bender-Schmidt)
    .replace(/[\u2013\u2014]/g, '–')
    .replace(/\u2019|\u2018/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function toTitleCaseIfAllCaps(text: string): string {
  const letters = text.replace(/[^a-zA-Z]/g, '')
  if (!letters) return text
  const upperRatio =
    letters.replace(/[^A-Z]/g, '').length / letters.length
  if (upperRatio < 0.8) return text

  const keepUpper = new Set([
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'DC', 'AC', 'PDE', 'ODE', 'LTI', 'CTFT', 'DTFT', 'FFT', 'DFT',
    'ADC', 'DAC', 'PWM', 'SCI', 'SPI', 'I2C', 'UART', 'GPIO', 'CPU',
    'ALU', 'PLL', 'QEP', 'CISC', 'RISC', 'VLSI', 'DSP', 'RF', 'EM',
    'AI', 'ML', 'OS', 'DBMS', 'CN', 'DSA', 'OOP', 'SQL', 'IC',
  ])
  const smallWords = new Set(['and', 'of', 'in', 'to', 'for', 'with', 'on', 'the', 'a', 'an', 'via'])

  return text
    .split(/\s+/)
    .map((word, idx) => {
      const stripped = word.replace(/[^A-Za-z0-9]/g, '')
      if (keepUpper.has(stripped.toUpperCase())) return word.toUpperCase()
      if (/^[A-Z]{2,5}\d{2,4}[A-Z0-9]*$/.test(stripped)) return word.toUpperCase()
      const lower = word.toLowerCase()
      if (idx > 0 && smallWords.has(lower)) return lower
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

function extractSubjectNameAndCode(
  rawTitle: string,
  index: number
): { name: string; code: string } {
  let title = cleanLine(rawTitle)
  let code = ''

  // Check trailing parenthetical code: "ELECTROMAGNETIC FIELD THEORY (EEE102)"
  const parenCodeMatch = title.match(/\(([A-Z]{2,5}\s?\d{2,4}[A-Z0-9]{0,4})\)\s*$/i)
  if (parenCodeMatch) {
    code = parenCodeMatch[1].replace(/\s+/g, '').toUpperCase()
    title = title.slice(0, parenCodeMatch.index).trim()
  }

  // Check leading code: "EEE102 - Electromagnetic Field Theory"
  if (!code) {
    const leadingCodeMatch = title.match(CODED_SUBJECT_RE)
    if (leadingCodeMatch) {
      code = leadingCodeMatch[1].toUpperCase()
      title = leadingCodeMatch[2].trim()
    }
  }

  const formattedName = toTitleCaseIfAllCaps(title)

  if (!code) {
    const initials = formattedName
      .replace(/[^a-zA-Z\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 0 && !['and', 'of', 'the', 'in', 'for'].includes(w.toLowerCase()))
      .map((w) => w[0].toUpperCase())
      .join('')
      .slice(0, 4)
    code = `${initials || 'SUBJ'}${101 + index}`
  }

  return { name: formattedName, code }
}

function inferSubjectType(name: string): SubjectType {
  return /\b(?:lab|laboratory|practical|workshop)\b/i.test(name) ? 'lab' : 'theory'
}

function inferIcon(name: string, type: SubjectType): SupportedSubjectIcon {
  const lower = name.toLowerCase()
  if (type === 'lab') {
    return /circuit|analog|electronic|micro|bio|chem/.test(lower)
      ? 'Microscope'
      : 'FlaskConical'
  }
  if (/math|calcul|algebra|probab|statist|numeric|differential/.test(lower)) {
    return 'Calculator'
  }
  if (/microcontroller|microprocessor|embedded|computer|architecture|vlsi|system/.test(lower)) {
    return 'Cpu'
  }
  if (/digital|data\s*struct|algorithm|program|software|coding|binary|signal/.test(lower)) {
    return 'Binary'
  }
  if (/measure|instrument|control|sensor|metrology/.test(lower)) {
    return 'Gauge'
  }
  if (/electric|electromag|circuit|network|power|machine|transformer|energy|field/.test(lower)) {
    return 'Zap'
  }
  return 'BookOpen'
}

function inferDifficulty(topicName: string): DifficultyLevel {
  const lower = topicName.toLowerCase()
  if (/^(?:introduction|overview|review|definition|basic|fundamentals|types|classification)/.test(lower)) {
    return 'easy'
  }
  if (
    /(?:theorem|equation|transform|nonlinear|higher order|maxwell|poynting|runge-kutta|crank-nicholson|convolution|z-transform|epwm|ecap|interrupt|architecture|parallel operation|hopkinson|sumpner)/.test(
      lower
    )
  ) {
    return 'hard'
  }
  return 'medium'
}

function inferPriority(topicName: string): PriorityLevel {
  const lower = topicName.toLowerCase()
  if (
    /(?:theorem|law|equation|transform|method|properties|characteristics|testing|working principle|maxwell|convolution|sampling|architecture|interrupt|adc|epwm)/.test(
      lower
    )
  ) {
    return 'high'
  }
  if (/^(?:overview|sample|applications)/.test(lower)) {
    return 'low'
  }
  return 'medium'
}

/**
 * Splits a syllabus paragraph into clean individual topics on top-level
 * commas/semicolons while preserving parenthetical sub-topic lists intact.
 */
function splitTopicsPreservingParens(text: string): string[] {
  const items: string[] = []
  let current = ''
  let parenDepth = 0

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '(' || ch === '[') {
      parenDepth++
      current += ch
    } else if (ch === ')' || ch === ']') {
      parenDepth = Math.max(0, parenDepth - 1)
      current += ch
    } else if ((ch === ',' || ch === ';') && parenDepth === 0) {
      if (current.trim()) items.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim()) items.push(current.trim())

  // Clean each extracted topic item
  const cleaned: string[] = []
  for (let item of items) {
    // Strip leading conjunctions like "and " or "& "
    item = item
      .replace(/^(?:and|&)\s+/i, '')
      .replace(/[.;:,\s]+$/, '')
      .trim()

    if (!item || item.length < 2) continue

    // Capitalize first letter cleanly
    item = item.charAt(0).toUpperCase() + item.slice(1)
    cleaned.push(item)
  }

  return cleaned
}

/**
 * Processes accumulated raw content lines for a single unit/chapter into
 * clean, deduplicated ExtractedTopic items.
 */
function parseUnitTopics(rawLines: string[]): ExtractedTopic[] {
  // Group lines into logical bullet/paragraph blocks
  const blocks: Array<{ label: string; text: string }> = []
  let currentLabel = ''
  let currentBuffer = ''

  const flushBlock = () => {
    const trimmed = currentBuffer.trim()
    if (trimmed) {
      blocks.push({ label: currentLabel, text: trimmed })
    }
    currentLabel = ''
    currentBuffer = ''
  }

  for (const rawLine of rawLines) {
    const line = cleanLine(rawLine)
    if (!line || IGNORE_LINE_RE.test(line)) continue

    // Detect bullet start: "● Content: ...", "• Applications: ...", "- Topic..."
    const bulletMatch = line.match(/^(?:[●•▪◦‣–\-*]|\d+[.)])\s*(.+)$/)
    if (bulletMatch) {
      const body = bulletMatch[1].trim()
      const labelMatch = body.match(/^(content|topics?|syllabus|applications?|experiments?|list of experiments?)\s*:\s*(.*)$/i)
      if (labelMatch) {
        flushBlock()
        currentLabel = labelMatch[1].toLowerCase()
        currentBuffer = labelMatch[2].trim()
      } else {
        flushBlock()
        currentLabel = ''
        currentBuffer = body
      }
      continue
    }

    // Detect non-bulleted label start: "Content: ...", "Applications: ..."
    const plainLabelMatch = line.match(/^(content|topics?|syllabus|applications?|experiments?)\s*:\s*(.*)$/i)
    if (plainLabelMatch) {
      flushBlock()
      currentLabel = plainLabelMatch[1].toLowerCase()
      currentBuffer = plainLabelMatch[2].trim()
      continue
    }

    // Continuation line of the current block
    if (!currentBuffer) {
      currentBuffer = line
    } else if (currentBuffer.endsWith('-') && !currentBuffer.endsWith(' -')) {
      // Join hyphenated word wrap cleanly
      currentBuffer = currentBuffer + line
    } else {
      currentBuffer = `${currentBuffer} ${line}`
    }
  }
  flushBlock()

  const seen = new Set<string>()
  const topics: ExtractedTopic[] = []

  for (const block of blocks) {
    const isAppBlock = block.label.startsWith('application')
    const splitItems = splitTopicsPreservingParens(block.text)

    for (const rawTopic of splitItems) {
      const topicName = isAppBlock ? `Applications: ${rawTopic}` : rawTopic
      const dedupeKey = topicName.toLowerCase()
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)

      topics.push({
        name: topicName,
        difficulty: inferDifficulty(rawTopic),
        priority: inferPriority(rawTopic),
        selected: true,
      })
    }
  }

  return topics
}

// ── Main Deterministic Syllabus Scraper ───────────────────────────────────────

interface WorkingUnit {
  name: string
  lines: string[]
}

interface WorkingSubject {
  rawTitle: string
  units: WorkingUnit[]
  looseLines: string[]
}

/**
 * Deterministically scrapes Subjects, Chapters/Units, and Topics from raw
 * syllabus PDF text without requiring an external LLM call.
 */
export function scrapeSyllabusFromText(
  rawText: string,
  fallbackSubjectName?: string
): ExtractedSubject[] {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')

  const workingSubjects: WorkingSubject[] = []
  let currentSubject: WorkingSubject | null = null
  let currentUnit: WorkingUnit | null = null
  let inStopSection = false

  const ensureSubject = (rawTitle: string): WorkingSubject => {
    const sub: WorkingSubject = { rawTitle, units: [], looseLines: [] }
    workingSubjects.push(sub)
    currentSubject = sub
    currentUnit = null
    inStopSection = false
    return sub
  }

  for (const rawLine of lines) {
    const line = cleanLine(rawLine)
    if (!line) continue

    // 1. Check for explicit Subject / Course header (always exits any stop section)
    const explicitSubjectMatch = line.match(EXPLICIT_SUBJECT_RE)
    if (explicitSubjectMatch) {
      ensureSubject(explicitSubjectMatch[1])
      continue
    }

    // 2. Check for coded subject header like "EEE102 - Electromagnetic Field Theory"
    const codedSubjectMatch = line.match(CODED_SUBJECT_RE)
    if (codedSubjectMatch && !CHAPTER_HEADER_RE.test(line)) {
      ensureSubject(line)
      continue
    }

    // 3. Check if we entered a non-syllabus footer section (Textbooks / References)
    if (STOP_SECTION_RE.test(line)) {
      inStopSection = true
      continue
    }
    if (inStopSection) continue

    // 4. Skip metadata lines like "Total Credits: 4"
    if (IGNORE_LINE_RE.test(line)) continue

    // 5. Check for Chapter / Unit / Module header
    const chapterMatch = line.match(CHAPTER_HEADER_RE)
    if (chapterMatch) {
      const targetSubject =
        currentSubject ?? ensureSubject(fallbackSubjectName || 'Uploaded Syllabus')
      const unit: WorkingUnit = { name: line, lines: [] }
      targetSubject.units.push(unit)
      currentUnit = unit
      continue
    }

    // 6. Otherwise, accumulate content line into current unit (or subject loose lines)
    if (currentUnit !== null) {
      (currentUnit as WorkingUnit).lines.push(line)
    } else if (currentSubject !== null) {
      (currentSubject as WorkingSubject).looseLines.push(line)
    }
  }

  // Convert working structures into StudyOS ExtractedSubject[]
  const results: ExtractedSubject[] = []

  workingSubjects.forEach((ws, subIdx) => {
    const { name, code } = extractSubjectNameAndCode(ws.rawTitle, subIdx)
    const subjectType = inferSubjectType(name)
    const icon = inferIcon(name, subjectType)

    const units: ExtractedUnit[] = []

    if (ws.units.length > 0) {
      ws.units.forEach((wu, uIdx) => {
        const topics = parseUnitTopics(wu.lines)
        if (topics.length > 0) {
          units.push({
            name: wu.name,
            order_index: uIdx,
            topics,
          })
        }
      })
    } else if (ws.looseLines.length > 0) {
      // Fallback if a subject had topics without explicit Unit headers
      const topics = parseUnitTopics(ws.looseLines)
      if (topics.length > 0) {
        units.push({
          name: subjectType === 'lab' ? 'List of Experiments' : 'Unit I: Course Topics',
          order_index: 0,
          topics,
        })
      }
    }

    if (units.length > 0) {
      results.push({
        name,
        code,
        color: SUBJECT_PALETTE[results.length % SUBJECT_PALETTE.length],
        icon,
        subject_type: subjectType,
        selected: true,
        units,
      })
    }
  })

  return results
}
