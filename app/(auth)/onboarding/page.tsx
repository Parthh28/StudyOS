'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { importExtractedSubjects } from '@/lib/actions/syllabus-import'
import { PdfSyllabusExtractor } from '@/components/pdf-syllabus-extractor'
import type { ExtractedSubject } from '@/lib/types/syllabus-extractor'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  BookOpen,
  ChevronRight,
  ChevronLeft,
  User,
  Target,
  Check,
  Loader2,
} from 'lucide-react'

const STEPS = [
  { id: 1, label: 'Profile', description: 'Tell us about yourself' },
  {
    id: 2,
    label: 'Syllabus PDF',
    description: 'Upload your syllabus to auto-organize subjects, chapters & topics',
  },
  { id: 3, label: 'Goals', description: 'Set your weekly target' },
]

export default function OnboardingPage() {
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)

  // Step 1: Profile
  const [fullName, setFullName] = useState('')
  const [institution, setInstitution] = useState('')
  const [targetYear, setTargetYear] = useState('2027')

  // Step 2: Extracted Syllabus PDF
  const [extractedSubjects, setExtractedSubjects] = useState<ExtractedSubject[]>([])
  const [isExtractingPdf, setIsExtractingPdf] = useState(false)

  // Step 3: Weekly Goal
  const [weeklyGoal, setWeeklyGoal] = useState(20)

  const selectedSubjectsCount = extractedSubjects.filter((s) => s.selected).length
  const selectedUnitsCount = extractedSubjects
    .filter((s) => s.selected)
    .reduce(
      (acc, s) =>
        acc + s.units.filter((u) => u.topics.some((t) => t.selected)).length,
      0
    )
  const selectedTopicsCount = extractedSubjects
    .filter((s) => s.selected)
    .reduce(
      (acc, s) =>
        acc +
        s.units.reduce(
          (uAcc, u) => uAcc + u.topics.filter((t) => t.selected).length,
          0
        ),
      0
    )

  const handleFinish = async () => {
    setLoading(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      // 1. Save profile first (required before inserting subjects)
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: fullName.trim(),
        institution: institution.trim(),
        target_year: parseInt(targetYear, 10) || 2026,
        weekly_goal_hours: weeklyGoal,
      })
      if (profileError) throw profileError

      // 2. Import extracted syllabus subjects -> chapters/units -> topics if uploaded
      if (selectedSubjectsCount > 0 && selectedTopicsCount > 0) {
        const importRes = await importExtractedSubjects(extractedSubjects)
        if (!importRes.success) {
          throw new Error(importRes.error || 'Failed to save extracted syllabus.')
        }
        toast.success(
          `Welcome, ${fullName.split(' ')[0]}! Imported ${importRes.importedSubjectsCount} subjects & ${importRes.importedTopicsCount} topics.`
        )
      } else {
        toast.success(`Welcome to StudyOS, ${fullName.split(' ')[0]}! 🎓`)
      }

      router.push('/dashboard')
      router.refresh()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong'
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl gradient-primary mb-3 glow-primary">
          <BookOpen className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">
          Set up your StudyOS
        </h1>
        <p className="text-text-muted text-sm mt-1">
          Takes about 60 seconds
        </p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center justify-center gap-2 mb-8">
        {STEPS.map((s, idx) => (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-all duration-300 ${
                step > s.id
                  ? 'bg-success text-white'
                  : step === s.id
                  ? 'gradient-primary text-white glow-primary'
                  : 'bg-surface-2 text-text-muted'
              }`}
            >
              {step > s.id ? <Check className="w-3.5 h-3.5" /> : s.id}
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={`w-14 h-0.5 rounded transition-all duration-300 ${
                  step > s.id ? 'bg-success' : 'bg-surface-2'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {/* Card */}
      <div className="bg-card border border-border rounded-2xl p-7 sm:p-8 shadow-2xl">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-foreground">
            {STEPS[step - 1].label}
          </h2>
          <p className="text-text-muted text-sm">{STEPS[step - 1].description}</p>
        </div>

        {/* ── Step 1: Profile ─────────────────────────────────────── */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="full-name" className="text-foreground text-sm font-medium">
                Full Name
              </Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <Input
                  id="full-name"
                  placeholder="e.g. Alex Rivera"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="pl-10 bg-surface border-surface-2 text-foreground placeholder:text-text-muted focus:border-indigo h-11"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="institution" className="text-foreground text-sm font-medium">
                Institution
              </Label>
              <Input
                id="institution"
                placeholder="e.g. Your University or College"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="bg-surface border-surface-2 text-foreground placeholder:text-text-muted focus:border-indigo h-11"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="target-year" className="text-foreground text-sm font-medium">
                Target Exam Year
              </Label>
              <div className="relative">
                <Target className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <Input
                  id="target-year"
                  type="number"
                  min={2025}
                  max={2035}
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                  className="pl-10 bg-surface border-surface-2 text-foreground focus:border-indigo h-11"
                />
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: Syllabus PDF Upload & Auto-Segregation ──────── */}
        {step === 2 && (
          <div className="space-y-4">
            <PdfSyllabusExtractor
              subjects={extractedSubjects}
              onSubjectsChange={setExtractedSubjects}
              onExtractingChange={setIsExtractingPdf}
            />
            {extractedSubjects.length === 0 && !isExtractingPdf && (
              <p className="text-[11px] text-text-muted text-center">
                Don&apos;t have your syllabus PDF right now? You can skip this step and continue.
              </p>
            )}
          </div>
        )}

        {/* ── Step 3: Goals & Summary ─────────────────────────────── */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-foreground text-sm font-medium">
                  Weekly study goal
                </Label>
                <span className="text-2xl font-bold gradient-text">
                  {weeklyGoal}h
                </span>
              </div>

              <div className="relative">
                <input
                  id="weekly-goal-slider"
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={weeklyGoal}
                  onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, #2563EB 0%, #0D9488 ${
                      ((weeklyGoal - 5) / 55) * 100
                    }%, #334155 ${((weeklyGoal - 5) / 55) * 100}%, #334155 100%)`,
                  }}
                />
                <div className="flex justify-between text-xs text-text-muted mt-2">
                  <span>5h</span>
                  <span>30h</span>
                  <span>60h</span>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                {[10, 15, 20, 25, 30, 40].map((h) => (
                  <button
                    key={h}
                    type="button"
                    id={`goal-preset-${h}`}
                    onClick={() => setWeeklyGoal(h)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                      weeklyGoal === h
                        ? 'gradient-primary text-white'
                        : 'bg-surface-2 text-text-muted hover:text-foreground'
                    }`}
                  >
                    {h}h/week
                  </button>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div
              className="rounded-xl p-4 space-y-1.5"
              style={{
                background: 'rgba(37,99,235,0.08)',
                border: '1px solid rgba(37,99,235,0.15)',
              }}
            >
              <p className="text-xs font-semibold text-primary uppercase tracking-wide">
                Your Setup Summary
              </p>
              <p className="text-sm text-foreground">
                {fullName || 'Student'}{institution.trim() ? ` · ${institution.trim()}` : ''}
              </p>
              <p className="text-sm text-foreground">
                {selectedSubjectsCount > 0
                  ? `${selectedSubjectsCount} subject${selectedSubjectsCount !== 1 ? 's' : ''} · ${selectedUnitsCount} chapter${selectedUnitsCount !== 1 ? 's' : ''} · ${selectedTopicsCount} topics from PDF`
                  : 'Default curriculum subjects'}
              </p>
              <p className="text-sm text-foreground">
                {weeklyGoal} hours/week · Target: {targetYear}
              </p>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="flex gap-3 mt-8">
          {step > 1 && (
            <Button
              id="btn-prev-step"
              type="button"
              variant="outline"
              disabled={isExtractingPdf || loading}
              onClick={() => setStep((s) => s - 1)}
              className="flex-1 h-11 border-surface-2 text-foreground hover:bg-surface-2"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
          )}

          {step < 3 ? (
            <Button
              id="btn-next-step"
              type="button"
              disabled={(step === 1 && !fullName.trim()) || isExtractingPdf}
              onClick={() => setStep((s) => s + 1)}
              className="flex-1 h-11 gradient-primary text-white hover:opacity-90 glow-primary"
            >
              {step === 2 && extractedSubjects.length === 0 ? 'Skip for now' : 'Continue'}
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button
              id="btn-finish-onboarding"
              type="button"
              disabled={loading || isExtractingPdf}
              onClick={handleFinish}
              className="flex-1 h-11 gradient-primary text-white hover:opacity-90 glow-primary"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              {loading
                ? selectedSubjectsCount > 0
                  ? 'Importing syllabus…'
                  : 'Setting up…'
                : 'Launch StudyOS'}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
