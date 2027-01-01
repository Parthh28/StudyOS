import { redirect } from 'next/navigation'
import { CheckCircle2, Clock, Flame, Calendar, BarChart3, Award } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { StudyTrendsChart } from '@/components/study-trends-chart'
import { RevisionHeatmap, type HeatmapDay } from '@/components/revision-heatmap'

export default async function AnalyticsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const now = new Date()
  const oneEightyDaysAgo = new Date(now)
  oneEightyDaysAgo.setDate(now.getDate() - 180)

  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1))
  startOfWeek.setHours(0, 0, 0, 0)

  // Targeted parallel queries (only what Analytics needs — skips todos, exams, profiles, focus_scores)
  const [
    { data: subjectStatsRaw },
    { data: subjects },
    { data: allTopics },
    { data: allProgress },
    { data: chartSessions },
  ] = await Promise.all([
    supabase.from('subject_stats').select('subject_id, subject_name, total_topics, completed_topics').order('subject_name'),
    supabase.from('subjects').select('id, color, icon, code'),
    supabase.from('topics').select('id, subject_id'),
    supabase.from('topic_progress').select('topic_id, status').eq('user_id', user.id),
    supabase
      .from('study_sessions')
      .select('duration_mins, started_at, subject_id')
      .gte('started_at', oneEightyDaysAgo.toISOString()),
  ])

  const completedTopicIds = new Set(
    (allProgress || []).filter((p) => p.status === 'completed').map((p) => p.topic_id)
  )

  const totalTopics = (allTopics || []).length
  const completedTopics = (allTopics || []).filter((t) => completedTopicIds.has(t.id)).length
  const syllabusProgress = totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100)

  const subjectColorMap = new Map((subjects || []).map((s) => [s.id, s.color || '#3b82f6']))

  // Subject focus time distribution & weekly hours
  const subjectTimeMap: Record<string, number> = {}
  let totalSessionMins = 0
  let thisWeekMins = 0

  chartSessions?.forEach((s) => {
    const mins = s.duration_mins || 0
    if (s.subject_id) {
      subjectTimeMap[s.subject_id] = (subjectTimeMap[s.subject_id] || 0) + mins
      totalSessionMins += mins
    }
    if (new Date(s.started_at) >= startOfWeek) {
      thisWeekMins += mins
    }
  })

  let cumulativeOffset = 0
  const doughnutSegments = (subjectStatsRaw || [])
    .map((stat) => {
      const weight = subjectTimeMap[stat.subject_id] || 0
      const percentage = totalSessionMins > 0 ? Math.round((weight / totalSessionMins) * 100) : 0

      const strokeDasharray = `${percentage} ${100 - percentage}`
      const strokeDashoffset = -cumulativeOffset
      cumulativeOffset += percentage
      return {
        ...stat,
        subject_color: subjectColorMap.get(stat.subject_id) || '#3b82f6',
        percentage,
        weight,
        strokeDasharray,
        strokeDashoffset,
      }
    })
    .filter((s) => s.percentage > 0)
    .sort((a, b) => b.percentage - a.percentage)

  const dailyTotals = Array(14).fill(0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const heatmapMins = Array(180).fill(0)

  chartSessions?.forEach((s) => {
    const sessionDate = new Date(s.started_at)
    sessionDate.setHours(0, 0, 0, 0)
    const diffDays = Math.round((today.getTime() - sessionDate.getTime()) / (1000 * 3600 * 24))

    if (diffDays >= 0 && diffDays < 14) {
      const index = 13 - diffDays
      dailyTotals[index] += s.duration_mins / 60
    }

    if (diffDays >= 0 && diffDays < 180) {
      const index = 179 - diffDays
      heatmapMins[index] += s.duration_mins
    }
  })

  // Heatmap stats & preformatted days
  let total180DaysMins = 0
  let maxDayMins = 0
  let activeDaysCount = 0
  let currentStreak = 0
  let streakBroken = false

  for (let i = 179; i >= 0; i--) {
    const mins = heatmapMins[i]
    total180DaysMins += mins
    if (mins > 0) activeDaysCount++
    if (mins > maxDayMins) maxDayMins = mins

    if (!streakBroken) {
      if (mins > 0) {
        currentStreak++
      } else if (i < 179) {
        streakBroken = true
      }
    }
  }

  const heatmapDays: HeatmapDay[] = heatmapMins.map((mins, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (179 - i))
    return {
      dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      mins,
    }
  })

  const chartData = dailyTotals.map((val, idx) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (13 - idx))
    const name = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return { name, hours: Number(val.toFixed(1)) }
  })

  const weekHours = Math.floor(thisWeekMins / 60)
  const weekRemMins = thisWeekMins % 60

  return (
    <div className="flex-1 p-5 sm:p-6 md:p-8 lg:p-10 max-w-[1240px] w-full mx-auto space-y-8">
      {/* Header Section */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted">
            <BarChart3 className="w-3.5 h-3.5 text-primary" />
            Performance Overview
          </span>
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-foreground">
            Academic Analytics
          </h1>
          <p className="text-sm text-text-muted max-w-2xl leading-relaxed">
            A clear view of your study consistency, subject time allocation, and overall syllabus progression.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-card border border-border text-xs font-medium text-foreground shadow-xs self-start sm:self-auto">
          <Calendar className="w-4 h-4 text-primary" />
          <span>Rolling 180 Days</span>
        </div>
      </header>

      {/* Top 4-Card KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Syllabus Completion */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              Syllabus Progress
            </span>
            <span className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-3xl font-semibold tabular-nums text-foreground">
                {syllabusProgress}%
              </span>
              <span className="text-xs text-text-muted tabular-nums">
                {completedTopics}/{totalTopics} topics
              </span>
            </div>
            <div className="w-full bg-surface-2 h-2 rounded-full mt-3 overflow-hidden border border-border/60">
              <div
                className="bg-primary h-full rounded-full transition-all duration-700"
                style={{ width: `${syllabusProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* KPI 2: Studied This Week */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              This Week
            </span>
            <span className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-semibold tabular-nums text-foreground">
              {weekHours}h {weekRemMins}m
            </p>
            <p className="text-xs text-text-muted mt-1.5">
              Logged since Monday
            </p>
          </div>
        </div>

        {/* KPI 3: Current Streak */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              Current Streak
            </span>
            <span className="w-8 h-8 rounded-lg bg-warning/15 border border-warning/30 flex items-center justify-center text-warning">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-semibold tabular-nums text-foreground">
              {currentStreak}{' '}
              <span className="text-base font-normal text-text-muted">
                {currentStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
            <p className="text-xs text-text-muted mt-1.5 tabular-nums">
              {activeDaysCount} active study days in 180d
            </p>
          </div>
        </div>

        {/* KPI 4: Total Logged (180d) */}
        <div className="bg-card border border-border rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              Total Logged
            </span>
            <span className="w-8 h-8 rounded-lg bg-success/15 border border-success/30 flex items-center justify-center text-success">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-3xl font-semibold tabular-nums text-foreground">
              {Math.floor(total180DaysMins / 60)}h {total180DaysMins % 60}m
            </p>
            <p className="text-xs text-text-muted mt-1.5 tabular-nums">
              Best day: {Math.floor(maxDayMins / 60)}h {maxDayMins % 60}m
            </p>
          </div>
        </div>
      </section>

      {/* Middle Row: Study Trends + Subject Focus */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Study Time Trends */}
        <div className="lg:col-span-8 bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col min-h-[380px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-lg font-semibold text-foreground">Study Time Trends</h2>
              <p className="text-xs text-text-muted mt-0.5">
                Daily hours logged over the last 14 days
              </p>
            </div>
            <span className="text-xs font-medium text-text-muted bg-surface-2 px-2.5 py-1 rounded-md border border-border self-start sm:self-auto">
              Last 14 Days
            </span>
          </div>

          <div className="flex-1 w-full min-h-[270px]">
            <StudyTrendsChart data={chartData} />
          </div>
        </div>

        {/* Subject Focus Distribution */}
        <div className="lg:col-span-4 bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Subject Focus</h2>
            <p className="text-xs text-text-muted mt-0.5">
              Time allocation across courses
            </p>
          </div>

          {/* Doughnut Chart */}
          <div className="relative w-44 h-44 mx-auto">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <circle
                cx="18"
                cy="18"
                r="15.9155"
                fill="none"
                stroke="var(--surface-2)"
                strokeWidth="5"
              />
              {doughnutSegments.map((segment) => (
                <circle
                  key={segment.subject_id}
                  cx="18"
                  cy="18"
                  r="15.9155"
                  fill="none"
                  stroke={segment.subject_color}
                  strokeWidth="5"
                  strokeDasharray={segment.strokeDasharray}
                  strokeDashoffset={segment.strokeDashoffset}
                  className="transition-all duration-700"
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-full bg-card/90 m-6 border border-border/60">
              <span className="text-lg font-semibold tabular-nums text-foreground whitespace-nowrap">
                {Math.floor(totalSessionMins / 60)}h {totalSessionMins % 60}m
              </span>
              <span className="text-[11px] text-text-muted font-medium">
                Logged
              </span>
            </div>
          </div>

          {/* Legend */}
          <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
            {doughnutSegments.length > 0 ? (
              doughnutSegments.map((segment) => (
                <div
                  key={segment.subject_id}
                  className="flex items-center justify-between gap-3 py-1 px-2 rounded-lg hover:bg-surface-2/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: segment.subject_color }}
                    />
                    <span className="text-xs font-medium text-foreground truncate">
                      {segment.subject_name}
                    </span>
                  </div>
                  <span className="text-xs font-medium tabular-nums text-text-muted shrink-0">
                    {segment.weight >= 60
                      ? `${Math.floor(segment.weight / 60)}h ${segment.weight % 60}m`
                      : `${segment.weight}m`}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center text-xs text-text-muted py-4 bg-surface-2/40 rounded-xl border border-dashed border-border">
                No study sessions logged yet.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Row: Clip-Proof 180-Day Consistency Heatmap */}
      <section className="bg-card border border-border rounded-2xl p-6 shadow-sm">
        <RevisionHeatmap days={heatmapDays} />
      </section>
    </div>
  )
}
