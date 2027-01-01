import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import {
  FileUp,
  Target,
  Clock,
  BarChart3,
  CheckCircle2,
  Layers,
  ArrowRight,
  BookOpen,
  ShieldCheck,
} from 'lucide-react'

const FEATURES = [
  {
    icon: FileUp,
    title: 'Instant PDF Syllabus Extractor',
    description:
      'Upload any single-course or full-semester syllabus PDF. StudyOS automatically organizes it into subjects, chapters, and checkable topics in seconds.',
  },
  {
    icon: Target,
    title: 'Smart Focus Recommendations',
    description:
      'Never wonder what to study next. Focus Scores weigh exam urgency, neglect, weak topics, and subject balance to surface your highest-impact session.',
  },
  {
    icon: Layers,
    title: '3-Milestone Topic Tracking',
    description:
      'Track Syllabus, Notes, and Revision independently for every topic, and flag weak sections in one click for targeted review.',
  },
  {
    icon: ShieldCheck,
    title: 'Mastery & Weak Sections Hub',
    description:
      'Audit every weak subject and topic across your entire semester in one dedicated diagnostic view until everything is mastered.',
  },
  {
    icon: Clock,
    title: 'Pomodoro Focus Studio',
    description:
      'Run Classic (25/5), Deep Work (50/10), Flow (90/15), or custom sprints linked directly to a subject and topic — auto-logged to your history.',
  },
  {
    icon: BarChart3,
    title: '180-Day Analytics & Streaks',
    description:
      'Visualize 14-day study trends, subject time allocation, daily streaks, and a 180-day consistency heatmap built for long-term discipline.',
  },
]

const STEPS = [
  {
    number: '01',
    title: 'Upload your syllabus PDF',
    description:
      'Drop in your semester syllabus during onboarding (or every new semester in Settings) to auto-generate your workspace.',
  },
  {
    number: '02',
    title: 'Follow your Focus Zone',
    description:
      'Start each day knowing the exact subject that needs your attention most based on exams, neglect, and weak topics.',
  },
  {
    number: '03',
    title: 'Master every chapter',
    description:
      'Log focused Pomodoro sprints, check off syllabus/notes/revision milestones, and watch your consistency compound.',
  },
]

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single()

    if (!profile?.full_name) {
      redirect('/onboarding')
    }
    redirect('/dashboard')
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-50 bg-background/85 backdrop-blur-md border-b border-border/80">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="StudyOS" className="h-7 w-auto object-contain" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-text-muted">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground transition-colors">
              How it works
            </a>
            <a href="#pricing" className="hover:text-foreground transition-colors">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity shadow-xs"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-16 pb-20 md:pt-24 md:pb-28">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-card border border-border text-xs font-medium text-text-muted">
              <span className="w-2 h-2 rounded-full bg-success" />
              Free for students · Multi-semester PDF syllabus import
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold tracking-tight text-foreground leading-[1.1]">
              Turn any syllabus PDF into a calm, trackable study system.
            </h1>

            <p className="text-base sm:text-lg text-text-muted max-w-2xl mx-auto leading-relaxed">
              Upload your semester syllabus once. StudyOS automatically organizes every subject, chapter, and topic — then tells you exactly what to focus on next.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                href="/login?mode=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground text-[15px] font-medium hover:opacity-90 transition-opacity shadow-sm"
              >
                Start Free — No Card Required
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-lg bg-card border border-border text-foreground text-[15px] font-medium hover:bg-surface-2 transition-colors"
              >
                Sign in to Workspace
              </Link>
            </div>
          </div>

          {/* Product Preview Card */}
          <div className="mt-14 max-w-4xl mx-auto bg-card border border-border rounded-xl p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-border/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-border" />
                <span className="w-2.5 h-2.5 rounded-full bg-border" />
                <span className="w-2.5 h-2.5 rounded-full bg-border" />
                <span className="text-xs text-text-muted ml-2">StudyOS Workspace Preview</span>
              </div>
              <span className="text-xs text-text-muted">5 Subjects · 20 Chapters · 148 Topics</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Syllabus Progress', value: '64%' },
                { label: 'Study Time (Week)', value: '14h 20m' },
                { label: 'Topics Completed', value: '95 / 148' },
                { label: 'Current Streak', value: '12 days' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-background border border-primary/25 rounded-lg p-3.5"
                >
                  <p className="text-xs text-text-muted">{stat.label}</p>
                  <p className="text-xl font-semibold text-foreground mt-1.5 tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-background border border-primary/35 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">
                  Next Recommended Session
                </p>
                <p className="text-lg font-semibold text-foreground">
                  Engineering Mathematics – IV
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-surface-2 text-text-muted border border-border/60">
                    Exam in 9 days
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-md bg-surface-2 text-text-muted border border-border/60">
                    3 weak topics to review
                  </span>
                </div>
              </div>
              <Link
                href="/login?mode=signup"
                className="shrink-0 inline-flex items-center justify-center px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Start Study Session
              </Link>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-border/70 bg-card/40">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-20">
            <div className="max-w-xl mb-12 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                How it works
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
                From raw PDF to daily focus in under a minute.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="bg-card border border-border rounded-lg p-6 space-y-3"
                >
                  <span className="inline-block text-xs font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-md border border-primary/20">
                    Step {step.number}
                  </span>
                  <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t border-border/70">
          <div className="max-w-[1160px] mx-auto px-5 sm:px-8 py-20">
            <div className="max-w-xl mb-12 space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Everything you need
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
                Built for deep focus, not cluttered dashboards.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="bg-card border border-border rounded-lg p-6 space-y-3 hover:border-primary/40 transition-colors"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground">{title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing / Free Launch CTA */}
        <section id="pricing" className="border-t border-border/70 bg-card/40">
          <div className="max-w-[820px] mx-auto px-5 sm:px-8 py-20 text-center space-y-6">
            <div className="bg-card border border-primary/30 rounded-xl p-8 sm:p-10 space-y-6 shadow-md">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success bg-success/10 border border-success/25 px-3 py-1 rounded-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Free Early Access
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold text-foreground tracking-tight">
                Start organizing your semester for free.
              </h2>
              <p className="text-sm sm:text-base text-text-muted max-w-lg mx-auto leading-relaxed">
                Get full access to PDF syllabus extraction, smart focus scoring, Pomodoro tracking, Mastery Hub, and 180-day analytics with your own private student workspace.
              </p>
              <div className="pt-2">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground text-[15px] font-medium hover:opacity-90 transition-opacity shadow-sm"
                >
                  Create Your Free Account
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/70 py-8">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" />
            <span className="font-medium text-foreground">StudyOS</span>
            <span>· Academic Productivity System</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-foreground transition-colors">
              Sign in
            </Link>
            <Link href="/login?mode=signup" className="hover:text-foreground transition-colors">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
