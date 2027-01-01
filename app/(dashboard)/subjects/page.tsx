import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  BookOpen,
  Calculator,
  Cpu,
  Binary,
  Gauge,
  FlaskConical,
  Microscope,
  Zap,
  FileUp,
} from 'lucide-react'

// Map icon string from DB to actual Lucide component
const IconMap: Record<string, React.ElementType> = {
  BookOpen,
  Calculator,
  Cpu,
  Binary,
  Gauge,
  FlaskConical,
  Microscope,
  Zap,
}

export default async function SubjectsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Lightweight parallel queries (skips todos, exams, sessions, focus_scores for fast navigation)
  const [{ data: subjects }, { data: allTopics }, { data: allProgress }] = await Promise.all([
    supabase
      .from('subjects')
      .select('id, name, code, color, icon, order_index')
      .order('order_index', { ascending: true })
      .order('name', { ascending: true }),
    supabase.from('topics').select('id, subject_id'),
    supabase
      .from('topic_progress')
      .select('topic_id, status, notes_completed, revision_completed')
      .eq('user_id', user.id),
  ])

  const progMap = new Map((allProgress || []).map((p) => [p.topic_id, p]))

  const subjectCards = (subjects || []).map((sub) => {
    const subTopics = (allTopics || []).filter((t) => t.subject_id === sub.id)
    let totalTasks = 0
    let completedTasks = 0

    subTopics.forEach((t) => {
      totalTasks += 3
      const prog = progMap.get(t.id)
      if (prog) {
        if (prog.status === 'completed') completedTasks++
        if (prog.notes_completed) completedTasks++
        if (prog.revision_completed) completedTasks++
      }
    })

    const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
    return {
      ...sub,
      totalTopics: subTopics.length,
      progressPct,
    }
  })

  return (
    <div className="flex-1 p-5 md:p-10 max-w-[1200px] w-full mx-auto">
      <div className="mb-8 pb-6 border-b border-border flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">Subjects</h1>
          <p className="text-sm text-text-muted">Manage and track your curriculum progress across all courses.</p>
        </div>
        <Link
          href="/settings?tab=syllabus"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium shadow-sm hover:opacity-90 transition-all shrink-0 self-start sm:self-auto"
        >
          <FileUp className="w-4 h-4" />
          Import Syllabus PDF
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {subjectCards.map((sub) => {
          const IconComponent = IconMap[sub.icon || 'BookOpen'] || BookOpen
          const color = sub.color || '#3b82f6'

          return (
            <Link href={`/subjects/${sub.id}`} key={sub.id}>
              <div
                className="bg-card rounded-xl p-6 border border-border border-l-4 hover:shadow-lg transition-all cursor-pointer group h-full flex flex-col justify-between"
                style={{ borderLeftColor: color }}
              >
                <div>
                  <div className="flex justify-between items-start mb-4 gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-1 rounded-md bg-surface-2 text-text-muted text-xs font-medium tracking-wide mb-2 border border-border">
                        {sub.code || 'SUBJ'}
                      </span>
                      <h4 className="text-lg font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2">
                        {sub.name}
                      </h4>
                    </div>
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border border-border/50"
                      style={{ backgroundColor: `${color}1a`, color }}
                    >
                      <IconComponent className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-2 mt-6">
                  <div className="flex justify-between text-xs font-medium text-text-muted tabular-nums">
                    <span>{sub.totalTopics} topics</span>
                    <span>{sub.progressPct}%</span>
                  </div>
                  <div className="w-full h-2 bg-surface-2 rounded-full overflow-hidden border border-border/40">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${sub.progressPct}%`, backgroundColor: color }}
                    />
                  </div>
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

