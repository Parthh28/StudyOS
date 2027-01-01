import { getDashboardData, getWeakTopics } from '@/lib/actions/data'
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
  Target,
  Flame,
  Sparkles,
  Clock,
} from 'lucide-react'
import { TodoList } from '@/components/todo-list'
import { ExamCountdownWidget } from '@/components/exam-countdown-widget'
import { DashboardPlanMyDay } from '@/components/dashboard-plan-my-day'
import { DashboardMasterySummary } from '@/components/dashboard-mastery-summary'

// Map icon string from DB to actual Lucide component
const IconMap: Record<string, any> = {
  BookOpen,
  Calculator,
  Cpu,
  Binary,
  Gauge,
  FlaskConical,
  Microscope,
  Zap,
}

export default async function DashboardPage() {
  const { success, data } = await getDashboardData()

  if (!success || !data) {
    redirect('/login')
  }

  const { data: weakTopics } = await getWeakTopics()

  const { profile, subjectStats, recentSessions, hoursStudiedThisWeek, todos, exams, focusScores } = data
  const firstName = profile?.full_name?.split(' ')[0] || 'Student'

  // Weekly Goal Calculation
  const weeklyGoal = profile?.weekly_goal_hours || 20
  const weeklyGoalProgress = Math.min(hoursStudiedThisWeek / weeklyGoal, 1)
  const weeklyRingOffset = 264 * (1 - weeklyGoalProgress)

  // Overall Syllabus Calculation
  const totalTopics = subjectStats.reduce((acc: number, curr: any) => acc + (curr.total_topics || 0), 0)
  const completedTopics = subjectStats.reduce((acc: number, curr: any) => acc + (curr.completed_topics || 0), 0)
  const syllabusProgress = totalTopics === 0 ? 0 : completedTopics / totalTopics
  const syllabusRingOffset = 264 * (1 - syllabusProgress)

  // Focus Zone — powered by Postgres focus_scores view
  const primaryFocus = focusScores?.[0] || null
  const alternativeFocus = (focusScores || []).slice(1, 3)

  // Build per-factor reasoning strings for explainability
  const buildReasons = (fs: any): string[] => {
    if (!fs) return []
    const reasons: string[] = []
    if (fs.urgency_score > 0 && fs.days_until_exam != null) {
      const d = Math.round(fs.days_until_exam)
      const examLabel = fs.next_exam_name ? `${fs.next_exam_name}` : 'Exam'
      if (d === 0) reasons.push(`${examLabel} today`)
      else if (d === 1) reasons.push(`${examLabel} tomorrow`)
      else reasons.push(`${examLabel} in ${d} days`)
    }
    if (fs.weakness_score > 0 && fs.weak_topic_count > 0) {
      reasons.push(`${fs.weak_topic_count} weak topic${fs.weak_topic_count !== 1 ? 's' : ''} to review`)
    }
    if (fs.neglect_score >= 30) {
      const d = Math.round(Number(fs.days_since_studied))
      reasons.push(`Not studied in ${d} day${d !== 1 ? 's' : ''}`)
    }
    if (fs.balance_score > 20) {
      reasons.push('Falling behind other subjects')
    }
    return reasons
  }

  const primaryReasons = buildReasons(primaryFocus)
  const recommendationSummary = primaryReasons.length > 0
    ? primaryReasons[0].toLowerCase()
    : 'continue your progress'

  // Next upcoming exam (nearest exam_date >= today, fallback to first scheduled exam)
  const todayIso = new Date().toISOString().slice(0, 10)
  const sortedExams = [...(exams || [])].sort((a: any, b: any) =>
    String(a.exam_date || '').localeCompare(String(b.exam_date || ''))
  )
  const nextExam =
    sortedExams.find((e: any) => String(e.exam_date || '') >= todayIso) ||
    sortedExams[0] ||
    null
  const totalUpcomingExams = sortedExams.length
  const nextExamDateLabel = nextExam?.exam_date
    ? new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${String(nextExam.exam_date).slice(0, 10)}T00:00:00Z`))
    : null

  return (
    <div className="flex-1 p-5 md:p-10 max-w-[1200px] w-full mx-auto space-y-8">
      
      {/* Calm Hero Greeting (unhighlighted so KPI strip & Next Session stand out) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-5 border-b border-border/70 animate-fade-in-up">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wider text-text-muted uppercase">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: '2-digit' })}
          </p>
          <h1 className="text-3xl md:text-4xl font-semibold text-foreground tracking-tight">
            Good morning, {firstName}.
          </h1>
          <p className="text-sm text-text-muted max-w-2xl leading-relaxed">
            {primaryFocus 
              ? `Next up is ${primaryFocus.subject_name} (${recommendationSummary}). A focused session today will keep you right on track.`
              : `You're all caught up! Review your recent notes or add new subjects to continue building your knowledge streak.`}
          </p>
        </div>
        <DashboardPlanMyDay nextSubjectId={primaryFocus?.subject_id} initialTodos={todos || []} />
      </div>

      {/* Highlighted Feature 1: 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-up">
        {/* Card 1: Syllabus Progress */}
        <div className="bg-card border border-primary/25 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:border-primary/45 transition-all">
          <div className="flex justify-between items-center">
            <span className="text-xs font-medium text-text-muted">Syllabus Progress</span>
            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-semibold tabular-nums text-foreground">
              {Math.round(syllabusProgress * 100)}%
            </div>
            <div className="flex items-center justify-between mt-1.5 text-xs">
              <span className="text-text-muted">All subjects avg</span>
            </div>
          </div>
        </div>

        {/* Card 2: Study Time (Week) */}
        <div className="bg-card border border-primary/25 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:border-primary/45 transition-all">
          <div className="flex justify-between items-center">
            <span className="text-xs font-medium text-text-muted">Study Time (Week)</span>
            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-semibold tabular-nums text-foreground">
              {Math.floor(hoursStudiedThisWeek)}h {Math.round((hoursStudiedThisWeek % 1) * 60)}m
            </div>
            <div className="flex items-center justify-between mt-1.5 text-xs">
              <span className="text-text-muted">Target: {weeklyGoal}h</span>
              <span className={`tabular-nums font-medium ${hoursStudiedThisWeek >= weeklyGoal ? 'text-success' : 'text-text-muted'}`}>
                {Math.round(weeklyGoalProgress * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Topics Completed */}
        <div className="bg-card border border-primary/25 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:border-primary/45 transition-all">
          <div className="flex justify-between items-center">
            <span className="text-xs font-medium text-text-muted">Topics Completed</span>
            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-semibold tabular-nums text-foreground">{completedTopics}</div>
            <div className="flex items-center justify-between mt-1.5 text-xs">
              <span className="text-text-muted">Out of {totalTopics} total</span>
            </div>
          </div>
        </div>

        {/* Card 4: Upcoming Exams — Hierarchy: Next Exam Date + Name, then Total Exams */}
        <div className="bg-card border border-primary/25 rounded-xl p-5 flex flex-col justify-between shadow-sm hover:border-primary/45 transition-all">
          <div className="flex justify-between items-center">
            <span className="text-xs font-medium text-text-muted">Upcoming Exams</span>
            <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4 space-y-1">
            {nextExam && nextExamDateLabel ? (
              <div className="flex items-baseline gap-2 min-w-0">
                <span className="text-2xl font-semibold tabular-nums text-foreground shrink-0">
                  {nextExamDateLabel}
                </span>
                <span
                  className="text-xs font-medium text-foreground/80 truncate"
                  title={nextExam.name}
                >
                  · {nextExam.name}
                </span>
              </div>
            ) : (
              <div className="text-2xl font-semibold text-foreground">No exams</div>
            )}
            <div className="flex items-center justify-between text-xs pt-0.5">
              <span className="text-text-muted tabular-nums">
                {totalUpcomingExams} total exam{totalUpcomingExams !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (Focus & Subjects) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Highlighted Feature 2: Next Recommended Session Hero Block */}
          <section className="bg-card rounded-2xl p-6 border border-primary/35 shadow-md">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
              <div className="space-y-2">
                <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase inline-block">
                  Next Recommended Session
                </span>
                <h2 className="text-2xl font-semibold text-foreground tracking-tight">
                  {primaryFocus ? primaryFocus.subject_name : 'All caught up!'}
                </h2>
                {primaryFocus ? (
                  <div className="space-y-2 pt-0.5">
                    {/* Calm neutral factor pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      {primaryReasons.map((reason: string, i: number) => (
                        <span key={i} className="text-xs font-medium px-2.5 py-1 rounded-md bg-surface-2 text-text-muted border border-border/60">
                          {reason}
                        </span>
                      ))}
                      <span className="text-xs font-medium tabular-nums px-2.5 py-1 rounded-md bg-surface-2 text-foreground/85 border border-border/60">
                        Score {Number(primaryFocus.focus_score).toFixed(1)}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {primaryFocus.completed_topics} of {primaryFocus.total_topics} topics completed
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-text-muted max-w-lg">
                    You have completed all topics in your current subjects. Great job!
                  </p>
                )}
              </div>
              <Link
                href={`/dashboard?timer=open${primaryFocus ? `&subjectId=${primaryFocus.subject_id}` : ''}`}
                className="shrink-0 w-full md:w-auto px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-[15px] font-medium tracking-normal hover:opacity-90 transition-all shadow-sm inline-flex items-center justify-center"
              >
                Start Study Session
              </Link>
            </div>

            {/* Alternative suggestions (quiet, understated) */}
            {alternativeFocus.length > 0 && (
              <div className="mt-5 pt-4 border-t border-border/60">
                <p className="text-[11px] font-medium tracking-wider text-text-muted uppercase mb-2.5">Also consider</p>
                <div className="flex flex-wrap gap-2">
                  {alternativeFocus.map((alt: any) => {
                    const altReasons = buildReasons(alt)
                    return (
                      <Link
                        key={alt.subject_id}
                        href={`/subjects/${alt.subject_id}`}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2/60 border border-border/60 hover:border-border transition-colors group"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0 opacity-80"
                          style={{ backgroundColor: alt.subject_color || '#3b82f6' }}
                        />
                        <span className="text-xs font-medium text-foreground/90 group-hover:text-foreground transition-colors">
                          {alt.subject_name}
                        </span>
                        <span className="text-xs tabular-nums text-text-muted">
                          {Number(alt.focus_score).toFixed(1)}
                        </span>
                        {altReasons.length > 0 && (
                          <span className="text-xs text-text-muted hidden sm:inline">
                            · {altReasons[0]}
                          </span>
                        )}
                      </Link>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Exam Countdown & Pacing Engine */}
          <ExamCountdownWidget exams={exams || []} subjectStats={subjectStats} />

          {/* Academic Mastery & Focus Section (Weak Subjects, Mastered Subjects, Weak Topics, Mastered Topics) */}
          <DashboardMasterySummary 
            subjectStats={subjectStats} 
            recentSessions={recentSessions} 
            weakTopics={weakTopics || []} 
          />
        </div>

        {/* Right Column (Stats & Activity) */}
        <div className="lg:col-span-4 flex flex-col gap-5 lg:gap-8">
          
          {/* Progress Rings */}
          <section className="bg-card border border-border rounded-2xl p-6 shadow-md animate-fade-in-up delay-200">
            <h3 className="text-xl font-semibold text-foreground mb-6 text-center lg:text-left">Overview</h3>
            <div className="flex gap-4 sm:gap-6 justify-center">
              
              {/* Ring 1: Weekly Goal */}
              <div className="flex flex-col items-center gap-2 md:gap-3">
                <div className="relative w-24 h-24">
                  {/* Background circle */}
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" fill="none" r="42" stroke="currentColor" className="text-surface-2" strokeWidth="8"></circle>
                  </svg>
                  {/* Progress circle */}
                  <svg className="w-full h-full absolute top-0 left-0" viewBox="0 0 100 100">
                    <defs>
                      <linearGradient id="indigoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#00d9ff"></stop>
                        <stop offset="100%" stopColor="#10b981"></stop>
                      </linearGradient>
                    </defs>
                    <circle 
                      className="progress-ring__circle" 
                      cx="50" 
                      cy="50" 
                      fill="none" 
                      r="42" 
                      stroke="url(#indigoGradient)" 
                      strokeDasharray="264" 
                      strokeDashoffset={weeklyRingOffset}
                      strokeLinecap="round" 
                      strokeWidth="8"
                    ></circle>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-sm font-bold text-foreground">
                      {Math.floor(hoursStudiedThisWeek)}h {Math.round((hoursStudiedThisWeek % 1) * 60)}m
                    </span>
                    <span className="text-xs text-text-muted mt-1">/ {weeklyGoal}h</span>
                  </div>
                </div>
                <span className="text-xs font-semibold tracking-wider text-text-muted uppercase">Weekly Goal</span>
              </div>

              {/* Ring 2: Syllabus Progress */}
              <div className="flex flex-col items-center gap-2 md:gap-3">
                <div className="relative w-24 h-24">
                  {/* Background circle */}
                  <svg className="w-full h-full" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" fill="none" r="42" stroke="currentColor" className="text-surface-2" strokeWidth="8"></circle>
                  </svg>
                  {/* Progress circle */}
                  <svg className="w-full h-full absolute top-0 left-0" viewBox="0 0 100 100">
                    <defs>
                      <linearGradient id="violetGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#8b5cf6"></stop>
                        <stop offset="100%" stopColor="#00d9ff"></stop>
                      </linearGradient>
                    </defs>
                    <circle 
                      className="progress-ring__circle" 
                      cx="50" 
                      cy="50" 
                      fill="none" 
                      r="42" 
                      stroke="url(#violetGradient)" 
                      strokeDasharray="264" 
                      strokeDashoffset={syllabusRingOffset}
                      strokeLinecap="round" 
                      strokeWidth="8"
                    ></circle>
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-bold text-foreground">{Math.round(syllabusProgress * 100)}%</span>
                  </div>
                </div>
                <span className="text-xs font-semibold tracking-wider text-text-muted uppercase">Syllabus</span>
              </div>

            </div>
          </section>

          {/* Needs Revision Widget */}
          {weakTopics && weakTopics.length > 0 && (
            <div className="animate-fade-in-up delay-250">
              <section className="glass rounded-2xl p-6 border border-red-500/20 bg-red-500/5 shadow-[0_0_15px_rgba(239,68,68,0.05)] relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-red-500/10 rounded-full blur-[50px] pointer-events-none"></div>
                <div className="flex items-center gap-3 mb-4 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center border border-red-500/30">
                    <span className="text-red-500 text-sm font-bold">!</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-foreground">Needs Revision</h3>
                    <p className="text-xs text-red-400/80 mt-0.5">Topics you marked as weak</p>
                  </div>
                </div>
                <div className="space-y-2 relative z-10">
                  {weakTopics.map((topic: any) => (
                    <Link href={`/subjects/${topic.subject_id}`} key={topic.id}>
                      <div className="flex items-center justify-between p-3 bg-surface-2/30 hover:bg-surface-2/80 rounded-lg border border-red-500/10 cursor-pointer transition-colors group">
                        <div>
                          <p className="text-sm font-semibold text-foreground group-hover:text-red-400 transition-colors line-clamp-1">{topic.name}</p>
                          <p className="text-xs text-text-muted mt-0.5">{topic.subject?.name}</p>
                        </div>
                        <span className="text-[10px] font-bold text-red-500 uppercase tracking-widest bg-red-500/10 px-2 py-1 rounded shadow-sm">Review</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          )}


          {/* Activity Feed */}
          <section className="bg-card border border-border rounded-2xl p-6 shadow-md flex-1 animate-fade-in-up delay-400">
            <h3 className="text-xl font-semibold text-foreground mb-6">Recent Activity</h3>
            
            {recentSessions && recentSessions.length > 0 ? (
              <div className="relative pl-4 border-l border-surface-2 space-y-6">
                {recentSessions.map((session: any, i: number) => {
                  // Format time (e.g. "2 hours ago")
                  const sessionDate = new Date(session.started_at)
                  const diffHours = Math.round((new Date().getTime() - sessionDate.getTime()) / (1000 * 60 * 60))
                  const timeString = diffHours < 1 
                    ? 'Just now' 
                    : diffHours < 24 
                      ? `${diffHours} hours ago` 
                      : diffHours < 48 ? 'Yesterday' : `${Math.floor(diffHours/24)} days ago`

                  return (
                    <div key={session.id} className="relative">
                      <div 
                        className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border border-surface-2 ${i === 0 ? 'glow-primary' : ''}`}
                        style={{ backgroundColor: i === 0 ? '#2563EB' : '#334155' }}
                      ></div>
                      <p className="text-sm font-semibold text-foreground">{session.subject?.name || 'Study Session'}</p>
                      <p className="text-sm text-text-muted mt-1">
                        {session.topic?.name ? `Studied '${session.topic.name}'` : 'General study'} • {session.duration_mins} mins
                      </p>
                      <span className="text-xs text-slate-500 mt-1 block">{timeString}</span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-text-muted text-sm">
                No recent activity. Start a session to track your progress!
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  )
}
