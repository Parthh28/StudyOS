export interface FocusScoreInputSubject {
  id: string
  name: string
  color?: string | null
  icon?: string | null
  code?: string | null
}

export interface FocusScoreInputTopic {
  id: string
  subject_id: string
}

export interface FocusScoreInputProgress {
  topic_id: string
  status?: string | null
  mastery_level?: string | null
}

export interface FocusScoreInputExam {
  id: string
  subject_id?: string | null
  name: string
  exam_date: string
  status?: string | null
}

export interface FocusScoreInputSession {
  subject_id?: string | null
  started_at: string
}

export interface FocusScoreResult {
  subject_id: string
  subject_name: string
  subject_color: string
  subject_icon: string
  subject_code: string
  total_topics: number
  completed_topics: number
  weak_topic_count: number
  urgency_score: number
  neglect_score: number
  weakness_score: number
  balance_score: number
  focus_score: number
  days_until_exam: number | null
  next_exam_name: string | null
  next_exam_date: string | null
  days_since_studied: number
}

/**
 * Computes ranked Focus Zone recommendations across all active subjects.
 *
 * Weights:
 * - Urgency (exam proximity):  45% — any upcoming exam immediately boosts priority
 * - Weakness (weak topics):    25% — ratio of topics flagged weak
 * - Neglect (days untouched):  20% — caps at 100 after 10 days without a session
 * - Balance (behind average):  10% — soft tiebreaker for lagging subjects
 */
export function computeFocusScores(params: {
  subjects: FocusScoreInputSubject[]
  topics: FocusScoreInputTopic[]
  progress: FocusScoreInputProgress[]
  exams: FocusScoreInputExam[]
  sessions: FocusScoreInputSession[]
  now?: Date
}): FocusScoreResult[] {
  const { subjects, topics, progress, exams, sessions } = params
  const now = params.now ?? new Date()
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

  const progressByTopic = new Map(progress.map((p) => [p.topic_id, p]))

  // Map nearest upcoming exam (>= today) per subject
  const nearestExamBySubject = new Map<
    string,
    { exam: FocusScoreInputExam; daysUntil: number }
  >()

  for (const exam of exams) {
    if (!exam.subject_id || (exam.status && exam.status !== 'upcoming')) continue
    const isoDate = String(exam.exam_date || '').slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) continue
    const [y, m, d] = isoDate.split('-').map(Number)
    const examUtc = Date.UTC(y, m - 1, d)
    const daysUntil = Math.round((examUtc - todayUtc) / (24 * 60 * 60 * 1000))
    if (daysUntil < 0) continue

    const existing = nearestExamBySubject.get(exam.subject_id)
    if (!existing || daysUntil < existing.daysUntil) {
      nearestExamBySubject.set(exam.subject_id, { exam, daysUntil })
    }
  }

  // Map most recent study session per subject
  const lastSessionBySubject = new Map<string, number>()
  for (const session of sessions) {
    if (!session.subject_id || !session.started_at) continue
    const ts = new Date(session.started_at).getTime()
    if (!Number.isFinite(ts)) continue
    const prev = lastSessionBySubject.get(session.subject_id)
    if (prev === undefined || ts > prev) {
      lastSessionBySubject.set(session.subject_id, ts)
    }
  }

  // Per-subject topic counts
  const subjectStats = subjects.map((subject) => {
    const subTopics = topics.filter((t) => t.subject_id === subject.id)
    let completed = 0
    let weak = 0

    for (const t of subTopics) {
      const p = progressByTopic.get(t.id)
      if (p?.status === 'completed') completed++
      if (p?.mastery_level === 'weak') weak++
    }

    const total = subTopics.length
    const completionRatio = total > 0 ? completed / total : 0

    return {
      subject,
      total,
      completed,
      weak,
      completionRatio,
    }
  })

  const avgCompletion =
    subjectStats.length > 0
      ? subjectStats.reduce((sum, s) => sum + s.completionRatio, 0) / subjectStats.length
      : 0

  const scored: FocusScoreResult[] = []

  for (const { subject, total, completed, weak, completionRatio } of subjectStats) {
    // Skip subjects where every single topic is already completed (unless they have an upcoming exam!)
    const nearest = nearestExamBySubject.get(subject.id) || null
    if (total > 0 && completed >= total && !nearest) continue

    // 1. Urgency (0–100):
    //    - Exam today (0 days) -> 100
    //    - Exam within 90 days -> smoothly scales from 100 down to 20
    //    - Exam > 90 days -> minimum 15 so a scheduled exam still beats no-exam ties
    //    - No upcoming exam -> 0
    let urgencyScore = 0
    if (nearest) {
      if (nearest.daysUntil <= 90) {
        urgencyScore = Math.max(20, Math.min(100, 100 - (nearest.daysUntil / 90) * 80))
      } else {
        urgencyScore = 15
      }
    }

    // 2. Weakness (0–100): proportion of topics marked weak
    const weaknessScore = total > 0 ? (100 * weak) / total : 0

    // 3. Neglect (0–100): days since last studied * 10, capped at 100 (default 30d if never studied)
    const lastTs = lastSessionBySubject.get(subject.id)
    const daysSinceStudied =
      lastTs !== undefined
        ? Math.max(0, (now.getTime() - lastTs) / (24 * 60 * 60 * 1000))
        : 30
    const neglectScore = Math.min(100, daysSinceStudied * 10)

    // 4. Balance (0–100): how far behind the student's average completion across subjects
    const balanceScore = Math.max(0, Math.min(100, 100 * (avgCompletion - completionRatio)))

    const focusScore =
      0.45 * urgencyScore +
      0.25 * weaknessScore +
      0.2 * neglectScore +
      0.1 * balanceScore

    scored.push({
      subject_id: subject.id,
      subject_name: subject.name,
      subject_color: subject.color || '#3b82f6',
      subject_icon: subject.icon || 'BookOpen',
      subject_code: subject.code || 'SUBJ',
      total_topics: total,
      completed_topics: completed,
      weak_topic_count: weak,
      urgency_score: Number(urgencyScore.toFixed(1)),
      neglect_score: Number(neglectScore.toFixed(1)),
      weakness_score: Number(weaknessScore.toFixed(1)),
      balance_score: Number(balanceScore.toFixed(1)),
      focus_score: Number(focusScore.toFixed(1)),
      days_until_exam: nearest ? nearest.daysUntil : null,
      next_exam_name: nearest ? nearest.exam.name : null,
      next_exam_date: nearest ? nearest.exam.exam_date : null,
      days_since_studied: Number(daysSinceStudied.toFixed(1)),
    })
  }

  // Sort by highest focus_score DESC, breaking ties by nearest exam, then weak topics, then name
  scored.sort((a, b) => {
    if (b.focus_score !== a.focus_score) return b.focus_score - a.focus_score
    const aExam = a.days_until_exam ?? Number.POSITIVE_INFINITY
    const bExam = b.days_until_exam ?? Number.POSITIVE_INFINITY
    if (aExam !== bExam) return aExam - bExam
    if (b.weak_topic_count !== a.weak_topic_count) {
      return b.weak_topic_count - a.weak_topic_count
    }
    return a.subject_name.localeCompare(b.subject_name)
  })

  return scored
}
