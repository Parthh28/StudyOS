'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ExtractedSubject } from '@/lib/types/syllabus-extractor'

const MAX_SUBJECTS_PER_IMPORT = 15
const MAX_UNITS_PER_SUBJECT = 25
const MAX_TOPICS_PER_UNIT = 60
const MAX_NAME_LENGTH = 200
const MAX_CODE_LENGTH = 20
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const ALLOWED_ICONS = new Set([
  'BookOpen',
  'Calculator',
  'Cpu',
  'Binary',
  'Gauge',
  'FlaskConical',
  'Microscope',
  'Zap',
])

export interface ImportSyllabusResult {
  success: boolean
  importedSubjectsCount?: number
  importedUnitsCount?: number
  importedTopicsCount?: number
  subjectIds?: string[]
  error?: string
}

/**
 * Persists extracted subjects, units (chapters), and topics into Supabase
 * matching StudyOS's exact schema: subjects -> units -> topics.
 */
export async function importExtractedSubjects(
  subjects: ExtractedSubject[]
): Promise<ImportSyllabusResult> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: 'Not authenticated. Please sign in.' }
  }

  if (!Array.isArray(subjects) || subjects.length === 0) {
    return {
      success: false,
      error: 'Please provide at least one subject to import.',
    }
  }

  // Filter, sanitize, and bound payload size to prevent oversized writes
  const validSubjects = subjects
    .filter((s) => s && s.selected && typeof s.name === 'string' && s.name.trim().length > 0)
    .slice(0, MAX_SUBJECTS_PER_IMPORT)
    .map((s) => ({
      ...s,
      name: s.name.trim().slice(0, MAX_NAME_LENGTH),
      code:
        typeof s.code === 'string' && s.code.trim()
          ? s.code.trim().toUpperCase().slice(0, MAX_CODE_LENGTH)
          : 'SUBJ',
      color: typeof s.color === 'string' && HEX_COLOR_RE.test(s.color) ? s.color : '#3b82f6',
      icon: typeof s.icon === 'string' && ALLOWED_ICONS.has(s.icon) ? s.icon : 'BookOpen',
      units: (Array.isArray(s.units) ? s.units : [])
        .slice(0, MAX_UNITS_PER_SUBJECT)
        .map((u, idx) => ({
          ...u,
          name:
            typeof u.name === 'string' && u.name.trim()
              ? u.name.trim().slice(0, MAX_NAME_LENGTH)
              : `Unit ${idx + 1}`,
          order_index: idx,
          topics: (Array.isArray(u.topics) ? u.topics : [])
            .filter((t) => t && t.selected && typeof t.name === 'string' && t.name.trim().length > 0)
            .slice(0, MAX_TOPICS_PER_UNIT)
            .map((t) => ({
              ...t,
              name: t.name.trim().slice(0, MAX_NAME_LENGTH),
              difficulty:
                t.difficulty === 'easy' || t.difficulty === 'hard' ? t.difficulty : ('medium' as const),
              priority:
                t.priority === 'low' || t.priority === 'high' ? t.priority : ('medium' as const),
            })),
        }))
        .filter((u) => u.topics.length > 0),
    }))
    .filter((s) => s.units.length > 0)

  if (validSubjects.length === 0) {
    return {
      success: false,
      error: 'Please select at least one subject and topic to import.',
    }
  }

  // Ensure the user's profile row exists before inserting subjects (FK constraint)
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .single()

  if (!existingProfile) {
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({ id: user.id, full_name: '' }, { onConflict: 'id' })
    if (profileError) {
      console.error('Failed to ensure profile before syllabus import:', profileError)
      return { success: false, error: 'Failed to initialize user profile.' }
    }
  }

  // Find current max order_index for this user's subjects so new ones append cleanly
  const { data: existingSubjects } = await supabase
    .from('subjects')
    .select('order_index')
    .eq('user_id', user.id)
    .order('order_index', { ascending: false })
    .limit(1)

  const baseOrderIndex =
    existingSubjects && existingSubjects.length > 0
      ? (existingSubjects[0].order_index ?? 0) + 1
      : 0

  const createdSubjectIds: string[] = []
  let totalUnits = 0
  let totalTopics = 0

  for (let sIdx = 0; sIdx < validSubjects.length; sIdx++) {
    const subject = validSubjects[sIdx]

    const { data: insertedSubject, error: subError } = await supabase
      .from('subjects')
      .insert({
        user_id: user.id,
        name: subject.name,
        code: subject.code,
        color: subject.color || '#2563EB',
        icon: subject.icon || 'BookOpen',
        target_score: 75.0,
        subject_type: subject.subject_type === 'lab' ? 'lab' : 'theory',
        order_index: baseOrderIndex + sIdx,
      })
      .select('id')
      .single()

    if (subError || !insertedSubject) {
      console.error('Failed to insert extracted subject:', subError)
      return {
        success: false,
        error: `Failed to save subject "${subject.name}".`,
      }
    }

    createdSubjectIds.push(insertedSubject.id)

    // Insert units for this subject
    const unitPayload = subject.units.map((u, uIdx) => ({
      subject_id: insertedSubject.id,
      name: u.name,
      order_index: uIdx,
    }))

    const { data: insertedUnits, error: unitsError } = await supabase
      .from('units')
      .insert(unitPayload)
      .select('id, order_index')

    if (unitsError || !insertedUnits) {
      console.error('Failed to insert extracted units:', unitsError)
      return {
        success: false,
        error: `Failed to save chapters/units for "${subject.name}".`,
      }
    }

    totalUnits += insertedUnits.length

    // Map order_index -> unit UUID
    const unitIdByOrder = new Map<number, string>()
    insertedUnits.forEach((u) => {
      unitIdByOrder.set(u.order_index, u.id)
    })

    // Prepare topics across all units of this subject
    const topicRows: Array<{
      unit_id: string
      subject_id: string
      name: string
      difficulty: 'easy' | 'medium' | 'hard'
      priority: 'low' | 'medium' | 'high'
      status: 'pending'
      time_spent_mins: number
      revision_count: number
      is_bookmarked: boolean
    }> = []

    subject.units.forEach((u, uIdx) => {
      const unitId = unitIdByOrder.get(uIdx)
      if (!unitId) return
      u.topics.forEach((t) => {
        topicRows.push({
          unit_id: unitId,
          subject_id: insertedSubject.id,
          name: t.name,
          difficulty: t.difficulty,
          priority: t.priority,
          status: 'pending',
          time_spent_mins: 0,
          revision_count: 0,
          is_bookmarked: false,
        })
      })
    })

    // Batch insert topics in chunks of 100
    const CHUNK_SIZE = 100
    for (let i = 0; i < topicRows.length; i += CHUNK_SIZE) {
      const chunk = topicRows.slice(i, i + CHUNK_SIZE)
      const { error: topicsError } = await supabase.from('topics').insert(chunk)
      if (topicsError) {
        console.error('Failed to insert extracted topics chunk:', topicsError)
        return {
          success: false,
          error: `Failed to save topics for "${subject.name}".`,
        }
      }
      totalTopics += chunk.length
    }
  }

  revalidatePath('/', 'layout')
  revalidatePath('/dashboard')
  revalidatePath('/subjects')
  revalidatePath('/mastery')

  return {
    success: true,
    importedSubjectsCount: createdSubjectIds.length,
    importedUnitsCount: totalUnits,
    importedTopicsCount: totalTopics,
    subjectIds: createdSubjectIds,
  }
}
