'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  Save,
  Loader2,
  User,
  Target,
  Palette,
  LogOut,
  ShieldAlert,
  GraduationCap,
  Sliders,
  FileUp,
  Mail,
  KeyRound,
  RotateCcw,
} from 'lucide-react'
import { SyllabusImportWorkspace } from '@/components/syllabus-import-workspace'
import { PageLoader } from '@/components/page-loader'
import { toast } from 'sonner'
import { ThemeToggle } from '@/components/theme-toggle'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog'

type SettingsTab = 'profile' | 'syllabus' | 'security'

interface SavedProfileState {
  fullName: string
  institution: string
  weeklyGoal: number
}

const NAV_ITEMS: Array<{
  id: SettingsTab
  label: string
  icon: React.ElementType
}> = [
  { id: 'profile', label: 'Profile & Goals', icon: Sliders },
  { id: 'syllabus', label: 'Import Syllabus', icon: FileUp },
  { id: 'security', label: 'Account & Session', icon: ShieldAlert },
]

function SettingsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()

  const initialTabParam = searchParams.get('tab')
  const validInitialTab: SettingsTab =
    initialTabParam === 'syllabus' || initialTabParam === 'security'
      ? initialTabParam
      : 'profile'

  const [activeTab, setActiveTab] = useState<SettingsTab>(validInitialTab)

  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (tabParam === 'profile' || tabParam === 'syllabus' || tabParam === 'security') {
      setActiveTab(tabParam)
    }
  }, [searchParams])

  const [userEmail, setUserEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [institution, setInstitution] = useState('')
  const [weeklyGoal, setWeeklyGoal] = useState(20)

  const [savedState, setSavedState] = useState<SavedProfileState>({
    fullName: '',
    institution: '',
    weeklyGoal: 20,
  })

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => {
    async function loadProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user) {
        setUserEmail(user.email || '')
        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name, institution, weekly_goal_hours')
          .eq('id', user.id)
          .single()

        if (profile) {
          const loaded: SavedProfileState = {
            fullName: profile.full_name || '',
            institution: profile.institution || '',
            weeklyGoal: profile.weekly_goal_hours || 20,
          }
          setFullName(loaded.fullName)
          setInstitution(loaded.institution)
          setWeeklyGoal(loaded.weeklyGoal)
          setSavedState(loaded)
        }
      }
      setIsLoading(false)
    }
    loadProfile()
  }, [supabase])

  const hasUnsavedChanges =
    fullName.trim() !== savedState.fullName ||
    institution.trim() !== savedState.institution ||
    weeklyGoal !== savedState.weeklyGoal

  const handleResetChanges = () => {
    setFullName(savedState.fullName)
    setInstitution(savedState.institution)
    setWeeklyGoal(savedState.weeklyGoal)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!hasUnsavedChanges) return
    setIsSaving(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (user) {
      const nextState: SavedProfileState = {
        fullName: fullName.trim(),
        institution: institution.trim(),
        weeklyGoal: Math.max(1, Math.min(80, weeklyGoal || 20)),
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: nextState.fullName,
          institution: nextState.institution,
          weekly_goal_hours: nextState.weeklyGoal,
        })
        .eq('id', user.id)

      if (error) {
        toast.error('Failed to save settings.')
      } else {
        setSavedState(nextState)
        setFullName(nextState.fullName)
        setInstitution(nextState.institution)
        setWeeklyGoal(nextState.weeklyGoal)
        toast.success('Settings saved!')
        router.refresh()
      }
    }
    setIsSaving(false)
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    await supabase.auth.signOut()
    toast.success('Successfully logged out.')
    router.push('/login')
    router.refresh()
  }

  if (isLoading) {
    return <PageLoader label="Loading settings..." />
  }

  return (
    <div className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full space-y-6">
      {/* Page Header */}
      <header className="pb-5 border-b border-border space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-text-muted">
          Manage your profile, weekly study target, semester syllabus imports, and account security.
        </p>
      </header>

      {/* Mobile Horizontal Tab Strip (keeps form immediately visible above the fold) */}
      <div className="lg:hidden flex items-center gap-1 p-1 rounded-lg bg-card border border-border overflow-x-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex-1 min-w-max flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-text-muted hover:text-foreground'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {/* Professional 2-Column SaaS Settings Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Left Navigation Card (unified, clean single-line labels) */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            {userEmail && (
              <div className="px-4 py-3 border-b border-border">
                <p className="text-[11px] font-medium text-text-muted">Signed in as</p>
                <p className="text-xs font-medium text-foreground truncate mt-0.5" title={userEmail}>
                  {userEmail}
                </p>
              </div>
            )}

            <nav className="p-1.5 space-y-0.5">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = activeTab === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors ${
                      isActive
                        ? 'bg-surface-2 text-foreground font-semibold'
                        : 'text-text-muted hover:bg-surface-2/50 hover:text-foreground font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-primary' : 'text-text-muted'
                      }`}
                    />
                    <span>{label}</span>
                  </button>
                )
              })}
            </nav>
          </div>
        </aside>

        {/* Right Content Panel */}
        <div className="lg:col-span-9 space-y-6">
          {/* TAB 1: PROFILE & GOALS */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              {/* Saved Form: Profile + Weekly Goal */}
              <form onSubmit={handleSave} className="space-y-6">
                <section className="bg-card border border-border rounded-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-border">
                    <h2 className="text-base font-semibold text-foreground">Academic Profile</h2>
                    <p className="text-xs text-text-muted mt-0.5">
                      Update your display name and institution shown in your workspace.
                    </p>
                  </div>

                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-text-muted" />
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary transition-colors"
                        placeholder="Enter your full name"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-text-muted" />
                        University / Institution
                      </label>
                      <input
                        type="text"
                        value={institution}
                        onChange={(e) => setInstitution(e.target.value)}
                        className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary transition-colors"
                        placeholder="Enter your university or college"
                      />
                    </div>
                  </div>
                </section>

                {/* Weekly Study Goal Card (Slider + Quick Presets) */}
                <section className="bg-card border border-border rounded-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                        <Target className="w-4 h-4 text-primary" />
                        Weekly Study Goal
                      </h2>
                      <p className="text-xs text-text-muted mt-0.5">
                        Set any weekly target from 5 to 60 hours.
                      </p>
                    </div>
                    <span className="text-lg font-semibold tabular-nums text-foreground">
                      {weeklyGoal} hrs / week
                    </span>
                  </div>

                  <div className="p-6 space-y-5">
                    <div className="space-y-2">
                      <input
                        type="range"
                        min={5}
                        max={60}
                        step={1}
                        value={weeklyGoal}
                        onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                        aria-label="Weekly study goal in hours"
                        className="w-full h-2 rounded-full accent-primary cursor-pointer"
                      />
                      <div className="flex justify-between text-xs text-text-muted tabular-nums">
                        <span>5h</span>
                        <span>20h</span>
                        <span>40h</span>
                        <span>60h</span>
                      </div>
                    </div>

                    <div className="flex gap-2 flex-wrap">
                      {[10, 15, 20, 25, 30, 40].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setWeeklyGoal(h)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium tabular-nums transition-colors border ${
                            weeklyGoal === h
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background border-border text-text-muted hover:text-foreground hover:bg-surface-2'
                          }`}
                        >
                          {h}h / week
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Form Save Bar with Dirty-State Indicator */}
                  <div className="px-6 py-3.5 bg-surface-2/40 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-text-muted">
                      {hasUnsavedChanges ? (
                        <span className="text-warning font-medium">You have unsaved changes</span>
                      ) : (
                        'All profile & goal changes are saved'
                      )}
                    </p>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      {hasUnsavedChanges && (
                        <button
                          type="button"
                          onClick={handleResetChanges}
                          disabled={isSaving}
                          className="px-3.5 py-2 rounded-lg bg-card hover:bg-surface-2 border border-border text-text-muted hover:text-foreground text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={isSaving || !hasUnsavedChanges}
                        className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium text-xs shadow-xs hover:opacity-90 transition-opacity inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save Changes
                      </button>
                    </div>
                  </div>
                </section>
              </form>

              {/* Separate Instant-Apply Appearance Card (clearly outside the Save form) */}
              <section className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-foreground flex items-center gap-2">
                      <Palette className="w-4 h-4 text-primary" />
                      Appearance
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                      Choose the color theme that feels most comfortable for your eyes.
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-text-muted bg-surface-2 px-2.5 py-1 rounded-md border border-border/60 shrink-0">
                    Applies immediately
                  </span>
                </div>

                <div className="p-6 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-foreground">Color Mode</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Switch between calm dark mode and high-contrast light mode.
                    </p>
                  </div>
                  <ThemeToggle />
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: IMPORT SYLLABUS */}
          {activeTab === 'syllabus' && (
            <section className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Import Semester Syllabus PDF
                </h2>
                <p className="text-xs text-text-muted mt-0.5">
                  Upload a syllabus PDF for any semester or course to automatically extract subjects, chapters, and topics into your workspace.
                </p>
              </div>
              <SyllabusImportWorkspace />
            </section>
          )}

          {/* TAB 3: ACCOUNT & SESSION */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              {/* Account Credentials Card */}
              <section className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-border">
                  <h2 className="text-base font-semibold text-foreground">Account Security</h2>
                  <p className="text-xs text-text-muted mt-0.5">
                    Review your signed-in email and update your password anytime.
                  </p>
                </div>

                <div className="divide-y divide-border">
                  <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium text-text-muted flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        Email Address
                      </p>
                      <p className="text-sm font-medium text-foreground">
                        {userEmail || 'Signed-in account'}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-success bg-success/10 border border-success/25 px-2.5 py-1 rounded-md self-start sm:self-auto">
                      Verified
                    </span>
                  </div>

                  <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-foreground flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-text-muted" />
                        Password
                      </p>
                      <p className="text-xs text-text-muted">
                        Set a new password to keep your StudyOS account secure.
                      </p>
                    </div>
                    <Link
                      href="/update-password"
                      className="px-4 py-2 rounded-lg bg-surface-2 hover:bg-surface border border-border text-foreground text-xs font-medium transition-colors inline-flex items-center justify-center shrink-0 self-start sm:self-auto"
                    >
                      Change Password
                    </Link>
                  </div>
                </div>
              </section>

              {/* Session Sign-Out Card */}
              <section className="bg-card border border-border rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-border">
                  <h2 className="text-base font-semibold text-foreground">Session</h2>
                  <p className="text-xs text-text-muted mt-0.5">
                    Manage your active browser session on this device.
                  </p>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-danger" />
                      Sign out of StudyOS
                    </h3>
                    <p className="text-xs text-text-muted">
                      End your current session on this browser. Your data stays safely saved.
                    </p>
                  </div>

                  <Dialog>
                    <DialogTrigger
                      render={
                        <button
                          type="button"
                          className="px-4 py-2 rounded-lg bg-danger/10 hover:bg-danger text-danger hover:text-white border border-danger/30 font-medium text-xs transition-colors inline-flex items-center justify-center gap-2 shrink-0 self-start sm:self-auto"
                        />
                      }
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </DialogTrigger>
                    <DialogContent className="bg-card border border-border rounded-lg max-w-md p-6">
                      <DialogHeader>
                        <DialogTitle className="text-lg font-semibold text-foreground flex items-center gap-2">
                          <ShieldAlert className="w-5 h-5 text-danger" />
                          Confirm Sign Out
                        </DialogTitle>
                        <DialogDescription className="text-sm text-text-muted pt-1.5">
                          Are you sure you want to sign out? Your study progress and imported subjects are safely saved in your account.
                        </DialogDescription>
                      </DialogHeader>
                      <DialogFooter className="pt-4 flex gap-3 sm:justify-end">
                        <DialogClose
                          render={
                            <button
                              type="button"
                              className="px-4 py-2 rounded-lg text-sm font-medium text-foreground bg-surface-2 hover:bg-surface border border-border transition-colors"
                            />
                          }
                        >
                          Cancel
                        </DialogClose>
                        <button
                          type="button"
                          onClick={handleLogout}
                          disabled={isLoggingOut}
                          className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-danger hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2"
                        >
                          {isLoggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                          Yes, Sign Out
                        </button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading settings..." />}>
      <SettingsContent />
    </Suspense>
  )
}
