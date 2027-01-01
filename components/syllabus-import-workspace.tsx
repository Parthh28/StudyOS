'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  Loader2,
  ArrowRight,
  Upload,
  BookOpen,
  Layers,
} from 'lucide-react'
import { toast } from 'sonner'
import { PdfSyllabusExtractor } from '@/components/pdf-syllabus-extractor'
import { importExtractedSubjects } from '@/lib/actions/syllabus-import'
import type { ExtractedSubject } from '@/lib/types/syllabus-extractor'

export function SyllabusImportWorkspace() {
  const router = useRouter()
  const [subjects, setSubjects] = useState<ExtractedSubject[]>([])
  const [isExtracting, setIsExtracting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importSummary, setImportSummary] = useState<{
    subjects: number
    units: number
    topics: number
  } | null>(null)

  const selectedSubjectsCount = subjects.filter((s) => s.selected).length
  const selectedUnitsCount = subjects
    .filter((s) => s.selected)
    .reduce(
      (acc, s) =>
        acc + s.units.filter((u) => u.topics.some((t) => t.selected)).length,
      0
    )
  const selectedTopicsCount = subjects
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

  const handleImport = async () => {
    if (selectedSubjectsCount === 0 || selectedTopicsCount === 0) {
      toast.error('Select at least one subject and topic to import.')
      return
    }

    setIsImporting(true)
    try {
      const res = await importExtractedSubjects(subjects)
      if (!res.success) {
        toast.error(res.error || 'Failed to import syllabus.')
        return
      }

      setImportSummary({
        subjects: res.importedSubjectsCount || 0,
        units: res.importedUnitsCount || 0,
        topics: res.importedTopicsCount || 0,
      })
      setSubjects([])
      toast.success(
        `Imported ${res.importedSubjectsCount} subject${res.importedSubjectsCount !== 1 ? 's' : ''} and ${res.importedTopicsCount} topics!`
      )
      router.refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to import syllabus.'
      toast.error(msg)
    } finally {
      setIsImporting(false)
    }
  }

  const handleUploadAnother = () => {
    setImportSummary(null)
    setSubjects([])
  }

  return (
    <div className="space-y-6">
      {importSummary ? (
        <div className="bg-card border border-success/30 rounded-2xl p-6 sm:p-8 space-y-5 shadow-lg animate-fade-in">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-success/15 border border-success/30 flex items-center justify-center text-success shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">
                Syllabus Imported Successfully
              </h3>
              <p className="text-sm text-text-muted">
                Added{' '}
                <span className="text-foreground font-semibold">
                  {importSummary.subjects} subject{importSummary.subjects !== 1 ? 's' : ''}
                </span>
                ,{' '}
                <span className="text-foreground font-semibold">
                  {importSummary.units} chapter{importSummary.units !== 1 ? 's' : ''}
                </span>
                , and{' '}
                <span className="text-foreground font-semibold">
                  {importSummary.topics} topic{importSummary.topics !== 1 ? 's' : ''}
                </span>{' '}
                to your StudyOS workspace.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/subjects"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl gradient-primary text-primary-foreground text-xs font-bold shadow-md hover:opacity-90 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              View My Subjects
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleUploadAnother}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-surface hover:bg-surface-2 border border-border text-foreground text-xs font-semibold transition-all"
            >
              <Upload className="w-4 h-4 text-primary" />
              Upload Another Syllabus PDF
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6 shadow-lg">
          <PdfSyllabusExtractor
            subjects={subjects}
            onSubjectsChange={setSubjects}
            onExtractingChange={setIsExtracting}
          />

          {subjects.length > 0 && !isExtracting && (
            <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <Layers className="w-4 h-4 text-primary shrink-0" />
                <span>
                  Ready to import{' '}
                  <strong className="text-foreground">{selectedSubjectsCount}</strong>{' '}
                  subject{selectedSubjectsCount !== 1 ? 's' : ''},{' '}
                  <strong className="text-foreground">{selectedUnitsCount}</strong>{' '}
                  chapter{selectedUnitsCount !== 1 ? 's' : ''}, and{' '}
                  <strong className="text-foreground">{selectedTopicsCount}</strong>{' '}
                  topics.
                </span>
              </div>

              <button
                type="button"
                disabled={isImporting || selectedSubjectsCount === 0 || selectedTopicsCount === 0}
                onClick={handleImport}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl gradient-primary text-primary-foreground text-xs font-bold shadow-md hover:opacity-90 transition-all disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importing to StudyOS…
                  </>
                ) : (
                  <>
                    Import to My Subjects
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
