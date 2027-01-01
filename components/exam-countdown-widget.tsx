'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Flame, Loader2, X, Pencil, Trash2 } from 'lucide-react'
import { addExam, updateExam, deleteExam } from '@/lib/actions/data'
import { differenceInDays, parseISO } from 'date-fns'
import { ConfirmActionDialog } from '@/components/confirm-action-dialog'

type ExamWidgetProps = {
  exams: any[]
  subjectStats: any[]
}

export function ExamCountdownWidget({ exams, subjectStats }: ExamWidgetProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  // Form state
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [subjectId, setSubjectId] = useState(subjectStats[0]?.subject_id || '')
  const [examDate, setExamDate] = useState('')
  const [error, setError] = useState('')

  // Confirmation dialog state (supports both Update & Delete confirmations)
  const [confirmMode, setConfirmMode] = useState<'delete' | 'update' | null>(null)

  const openAddModal = () => {
    setEditingExamId(null)
    setName('')
    setSubjectId(subjectStats[0]?.subject_id || '')
    setExamDate('')
    setError('')
    setIsOpen(true)
  }

  const openEditModal = (exam: any) => {
    setEditingExamId(exam.id)
    setName(exam.name)
    setSubjectId(exam.subject_id)
    setExamDate(exam.exam_date)
    setError('')
    setIsOpen(true)
  }

  const executeDeleteExam = () => {
    if (!editingExamId) return
    startTransition(async () => {
      const res = await deleteExam(editingExamId)
      if (res.success) {
        setConfirmMode(null)
        setIsOpen(false)
        setEditingExamId(null)
        router.refresh()
      } else {
        setConfirmMode(null)
        setError(res.error || 'Failed to delete exam')
      }
    })
  }

  const executeSaveExam = () => {
    setError('')
    startTransition(async () => {
      const res = editingExamId
        ? await updateExam(editingExamId, { name, subject_id: subjectId, exam_date: examDate })
        : await addExam({ name, subject_id: subjectId, exam_date: examDate })

      if (res.success) {
        setConfirmMode(null)
        setIsOpen(false)
        setName('')
        setExamDate('')
        setEditingExamId(null)
        router.refresh()
      } else {
        setConfirmMode(null)
        setError(res.error || 'Failed to save exam')
      }
    })
  }

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !subjectId || !examDate) {
      setError('Please fill all fields')
      return
    }
    setError('')
    if (editingExamId) {
      setConfirmMode('update')
      return
    }
    executeSaveExam()
  }

  const selectedSubjectName =
    subjectStats.find((s) => s.subject_id === subjectId)?.subject_name || 'Subject'
  const examPreviewText = `${name || 'Exam'} · ${selectedSubjectName}${examDate ? ` · ${examDate}` : ''}`

  // Calculate stats for each exam using UTC calendar days to avoid SSR/client timezone hydration mismatch
  const nowUtc = new Date()
  const todayUtc = new Date(Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate()))

  const enrichedExams = exams
    .map((exam) => {
      const subject = subjectStats.find((s) => s.subject_id === exam.subject_id)
      const totalTopics = subject?.total_topics || 0
      const completedTopics = subject?.completed_topics || 0
      const remainingTopics = Math.max(0, totalTopics - completedTopics)

      const parsedExamDate = parseISO(exam.exam_date)
      const examUtc = new Date(
        Date.UTC(parsedExamDate.getFullYear(), parsedExamDate.getMonth(), parsedExamDate.getDate())
      )
      const daysLeft = Math.max(1, differenceInDays(examUtc, todayUtc))
      const velocity = (remainingTopics / daysLeft).toFixed(1)

      return {
        ...exam,
        subjectName: subject?.subject_name || 'Unknown',
        subjectColor: subject?.subject_color || '#3b82f6',
        remainingTopics,
        daysLeft,
        velocity,
      }
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)

  return (
    <>
      <section className="bg-card border border-border rounded-lg p-6 shadow-sm relative overflow-hidden">
        <div className="flex justify-between items-center mb-6 relative z-10">
          <div>
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              Exam Countdown
            </h3>
            <p className="text-xs text-text-muted mt-0.5">
              Next 14 days · Pacing &amp; required velocity
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="px-3 py-1.5 rounded-lg bg-background border border-border text-foreground text-xs font-medium hover:bg-surface-2 transition-colors inline-flex items-center gap-1.5"
            title="Add Exam"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add exam</span>
          </button>
        </div>

        {enrichedExams.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
            {enrichedExams.map((exam) => (
              <div
                key={exam.id}
                className="group bg-surface-2/60 border border-border rounded-lg p-4 flex flex-col justify-between hover:border-border/80 transition-colors"
              >
                <div className="flex justify-between items-start mb-4 gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: exam.subjectColor }}
                      />
                      <span className="text-[11px] font-medium text-text-muted truncate">
                        {exam.subjectName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-sm font-semibold text-foreground truncate">
                        {exam.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => openEditModal(exam)}
                        aria-label={`Edit ${exam.name}`}
                        className="text-text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-card opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-2xl font-semibold tabular-nums text-primary leading-none">
                      {exam.daysLeft}d
                    </span>
                    <span className="block text-[11px] font-medium text-text-muted mt-1">
                      Remaining
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex justify-between items-center">
                  <div className="flex flex-col">
                    <span className="text-xs text-text-muted">Required Velocity</span>
                    <span className="text-sm font-semibold tabular-nums text-foreground flex items-center gap-1.5 mt-0.5">
                      <Flame className="w-4 h-4 text-orange-500" />
                      {exam.remainingTopics === 0 ? 'Done!' : `${exam.velocity} topics / day`}
                    </span>
                  </div>
                  <div className="text-right flex flex-col">
                    <span className="text-xs text-text-muted">Remaining</span>
                    <span className="text-sm font-semibold tabular-nums text-foreground mt-0.5">
                      {exam.remainingTopics} topics
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6 text-text-muted text-sm bg-surface-2/20 rounded-lg border border-border border-dashed">
            No exams scheduled. Add one to start pacing!
          </div>
        )}
      </section>

      {/* Rectangular SaaS Add / Edit Exam Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="bg-card border border-border rounded-lg shadow-2xl w-full max-w-[520px] overflow-hidden">
            {/* Header Bar */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {editingExamId ? 'Edit Exam' : 'Add Upcoming Exam'}
                </h3>
                <p className="text-xs text-text-muted mt-0.5">
                  {editingExamId
                    ? 'Update the exam details or remove it from your schedule.'
                    : 'Schedule an exam to activate pacing and Focus Zone urgency.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close dialog"
                className="text-text-muted hover:text-foreground hover:bg-surface-2 transition-colors p-1.5 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSaveExam}>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1.5">
                    Exam Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Midterm 1, End Semester Exam"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-foreground text-sm focus:outline-none focus:border-primary transition-colors placeholder:text-text-muted"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-foreground block mb-1.5">
                      Subject
                    </label>
                    <select
                      value={subjectId}
                      onChange={(e) => setSubjectId(e.target.value)}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-foreground text-sm focus:outline-none focus:border-primary transition-colors"
                      required
                    >
                      {subjectStats.map((s) => (
                        <option key={s.subject_id} value={s.subject_id}>
                          {s.subject_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-foreground block mb-1.5">
                      Exam Date
                    </label>
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-foreground text-sm focus:outline-none focus:border-primary transition-colors"
                      required
                    />
                  </div>
                </div>

                {error && <p className="text-danger text-xs font-medium">{error}</p>}
              </div>

              {/* Footer Bar */}
              <div className="px-6 py-3.5 bg-surface-2/50 border-t border-border flex items-center justify-between gap-3">
                <div>
                  {editingExamId && (
                    <button
                      type="button"
                      onClick={() => setConfirmMode('delete')}
                      disabled={isPending}
                      className="px-3 py-2 rounded-lg bg-danger/10 text-danger hover:bg-danger/20 border border-danger/25 text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    disabled={isPending}
                    className="px-4 py-2 rounded-lg bg-card hover:bg-surface-2 border border-border text-foreground text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : editingExamId ? (
                      'Update Exam'
                    ) : (
                      'Create Exam'
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rectangular Delete / Update Confirmation Dialog */}
      <ConfirmActionDialog
        open={confirmMode !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmMode(null)
        }}
        variant={confirmMode === 'delete' ? 'danger' : 'primary'}
        title={confirmMode === 'delete' ? 'Delete this exam?' : 'Update exam details?'}
        description={
          confirmMode === 'delete'
            ? 'This will permanently remove the exam and recalculate your Focus Zone recommendations.'
            : 'Save these changes? Your exam countdown and Next Recommended Session will update immediately.'
        }
        itemPreview={examPreviewText}
        confirmLabel={confirmMode === 'delete' ? 'Delete Exam' : 'Save Changes'}
        isLoading={isPending}
        onConfirm={confirmMode === 'delete' ? executeDeleteExam : executeSaveExam}
      />
    </>
  )
}
