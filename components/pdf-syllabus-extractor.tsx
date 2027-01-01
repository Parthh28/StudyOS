'use client'

import { useState, useRef } from 'react'
import {
  FileText,
  Upload,
  Loader2,
  Check,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  BookOpen,
  Calculator,
  Cpu,
  Binary,
  Gauge,
  FlaskConical,
  Microscope,
  Zap,
  Layers,
} from 'lucide-react'
import { toast } from 'sonner'
import type {
  ExtractedSubject,
  ExtractedSyllabusResponse,
  SupportedSubjectIcon,
} from '@/lib/types/syllabus-extractor'

const ICON_MAP: Record<SupportedSubjectIcon, React.ElementType> = {
  BookOpen,
  Calculator,
  Cpu,
  Binary,
  Gauge,
  FlaskConical,
  Microscope,
  Zap,
}

interface PdfSyllabusExtractorProps {
  subjects: ExtractedSubject[]
  onSubjectsChange: (subjects: ExtractedSubject[]) => void
  onExtractingChange?: (isExtracting: boolean) => void
}

export function PdfSyllabusExtractor({
  subjects,
  onSubjectsChange,
  onExtractingChange,
}: PdfSyllabusExtractorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileSizeLabel, setFileSizeLabel] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isExtracting, setIsExtracting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [statusLabel, setStatusLabel] = useState('Uploading PDF...')
  const [error, setError] = useState<string | null>(null)
  const [expandedSubjects, setExpandedSubjects] = useState<Record<number, boolean>>({})
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({})

  const setExtractingState = (val: boolean) => {
    setIsExtracting(val)
    onExtractingChange?.(val)
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const processFile = async (file: File) => {
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      const msg = 'Please upload a valid PDF file (.pdf).'
      setError(msg)
      toast.error(msg)
      return
    }

    if (file.size > 15 * 1024 * 1024) {
      const msg = 'PDF is too large. Maximum size is 15 MB.'
      setError(msg)
      toast.error(msg)
      return
    }

    setError(null)
    setFileName(file.name)
    setFileSizeLabel(formatFileSize(file.size))
    setExtractingState(true)
    setUploadProgress(5)
    setStatusLabel('Uploading syllabus PDF...')

    let extractionInterval: ReturnType<typeof setInterval> | null = null

    try {
      const formData = new FormData()
      formData.append('file', file)

      const payload = await new Promise<
        Partial<ExtractedSyllabusResponse> & { error?: string }
      >((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', '/api/extract-syllabus')

        // Real upload progress (5% -> 45%)
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            const pct = Math.min(45, Math.max(8, Math.round((event.loaded / event.total) * 45)))
            setUploadProgress(pct)
          }
        }

        // Once upload finishes, animate server scraping/parsing progress (45% -> 94%)
        xhr.upload.onload = () => {
          setUploadProgress((prev) => Math.max(prev, 48))
          setStatusLabel('Extracting subjects & chapters...')
          extractionInterval = setInterval(() => {
            setUploadProgress((prev) => {
              if (prev >= 94) return prev
              const next = prev < 72 ? prev + 6 : prev + 2
              if (next >= 72) {
                setStatusLabel('Structuring topics...')
              }
              return Math.min(94, next)
            })
          }, 220)
        }

        xhr.onload = () => {
          if (extractionInterval) clearInterval(extractionInterval)
          try {
            const json = JSON.parse(xhr.responseText) as Partial<ExtractedSyllabusResponse> & {
              error?: string
            }
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(json)
            } else {
              reject(new Error(json.error || 'Failed to extract syllabus from PDF.'))
            }
          } catch {
            reject(new Error('Unexpected server response while extracting syllabus.'))
          }
        }

        xhr.onerror = () => {
          if (extractionInterval) clearInterval(extractionInterval)
          reject(new Error('Network error while uploading PDF. Please try again.'))
        }

        xhr.send(formData)
      })

      if (!payload.subjects || payload.subjects.length === 0) {
        throw new Error(payload.error || 'Failed to extract syllabus from PDF.')
      }

      setUploadProgress(100)
      setStatusLabel('Extraction complete!')
      await new Promise((r) => setTimeout(r, 250))

      onSubjectsChange(payload.subjects)
      // Auto-expand first subject and its first unit for instant visual confirmation
      setExpandedSubjects({ 0: true })
      setExpandedUnits({ '0-0': true })

      const unitCount = payload.subjects.reduce((acc, s) => acc + s.units.length, 0)
      const topicCount = payload.subjects.reduce(
        (acc, s) => acc + s.units.reduce((uAcc, u) => uAcc + u.topics.length, 0),
        0
      )

      toast.success(
        `Extracted ${payload.subjects.length} subject${payload.subjects.length !== 1 ? 's' : ''}, ${unitCount} chapter${unitCount !== 1 ? 's' : ''}, and ${topicCount} topics!`
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to extract syllabus.'
      setError(msg)
      toast.error(msg)
    } finally {
      if (extractionInterval) clearInterval(extractionInterval)
      setExtractingState(false)
      setUploadProgress(0)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      void processFile(file)
    }
    // Reset input so re-uploading the same filename still triggers onChange
    e.target.value = ''
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void processFile(file)
    }
  }

  const toggleSubjectSelected = (subjectIdx: number) => {
    const next = subjects.map((sub, idx) =>
      idx === subjectIdx ? { ...sub, selected: !sub.selected } : sub
    )
    onSubjectsChange(next)
  }

  const toggleTopicSelected = (
    subjectIdx: number,
    unitIdx: number,
    topicIdx: number
  ) => {
    const next = subjects.map((sub, sIdx) => {
      if (sIdx !== subjectIdx) return sub
      return {
        ...sub,
        units: sub.units.map((unit, uIdx) => {
          if (uIdx !== unitIdx) return unit
          return {
            ...unit,
            topics: unit.topics.map((topic, tIdx) =>
              tIdx === topicIdx ? { ...topic, selected: !topic.selected } : topic
            ),
          }
        }),
      }
    })
    onSubjectsChange(next)
  }

  const handleReset = () => {
    onSubjectsChange([])
    setFileName(null)
    setFileSizeLabel(null)
    setError(null)
    setExpandedSubjects({})
    setExpandedUnits({})
  }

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

  // ── Loading state with live percentage progress bar ───────────────
  if (isExtracting) {
    return (
      <div className="bg-surface/70 rounded-lg p-6 sm:p-7 space-y-5 border border-border">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm font-semibold text-foreground">{statusLabel}</h4>
              {fileName && (
                <p className="text-xs text-text-muted truncate mt-0.5">
                  {fileName} {fileSizeLabel ? `(${fileSizeLabel})` : ''}
                </p>
              )}
            </div>
          </div>
          <span className="text-lg font-semibold tabular-nums text-primary shrink-0">
            {uploadProgress}%
          </span>
        </div>

        {/* Percentage Progress Bar */}
        <div className="space-y-2">
          <div className="w-full h-2.5 bg-surface-2 rounded-full overflow-hidden border border-border/70">
            <div
              className="h-full bg-primary rounded-full transition-all duration-200 ease-out"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-text-muted">
            <span>Parsing subjects, chapters &amp; topics</span>
            <span className="tabular-nums font-medium text-foreground">{uploadProgress}% complete</span>
          </div>
        </div>
      </div>
    )
  }

  // ── Extracted preview & selection state ───────────────────────────
  if (subjects.length > 0) {
    return (
      <div className="space-y-3">
        {/* Summary Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-surface-2/80 border border-border">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-foreground flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary shrink-0" />
              <span>
                {selectedSubjectsCount} Subject{selectedSubjectsCount !== 1 ? 's' : ''} ·{' '}
                {selectedUnitsCount} Chapter{selectedUnitsCount !== 1 ? 's' : ''} ·{' '}
                {selectedTopicsCount} Topics
              </span>
            </p>
            {fileName && (
              <p className="text-xs text-text-muted truncate pl-6">{fileName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-card hover:bg-surface-2 border border-border text-xs font-semibold text-foreground transition-colors shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5 text-primary" />
            Replace PDF
          </button>
        </div>

        {/* Subjects -> Units -> Topics Tree */}
        <div className="max-h-[420px] overflow-y-auto space-y-3 pr-1">
          {subjects.map((subject, sIdx) => {
            const Icon = ICON_MAP[subject.icon] || BookOpen
            const isExpanded = Boolean(expandedSubjects[sIdx])
            const subjectTopicCount = subject.units.reduce(
              (acc, u) => acc + u.topics.filter((t) => t.selected).length,
              0
            )

            return (
              <div
                key={`${subject.code}-${sIdx}`}
                className={`rounded-xl border transition-all overflow-hidden ${
                  subject.selected
                    ? 'bg-card border-border shadow-xs'
                    : 'bg-surface/40 border-border/60 opacity-60'
                }`}
              >
                {/* Subject Header */}
                <div className="flex items-center gap-3 p-4">
                  <button
                    type="button"
                    onClick={() => toggleSubjectSelected(sIdx)}
                    aria-label={`Select ${subject.name}`}
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                      subject.selected
                        ? 'border-transparent text-white'
                        : 'border-border bg-background'
                    }`}
                    style={{
                      backgroundColor: subject.selected ? subject.color : undefined,
                    }}
                  >
                    {subject.selected && <Check className="w-3.5 h-3.5" />}
                  </button>

                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-border/50"
                    style={{
                      backgroundColor: `${subject.color}1f`,
                      color: subject.color,
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedSubjects((prev) => ({
                        ...prev,
                        [sIdx]: !prev[sIdx],
                      }))
                    }
                    className="flex-1 min-w-0 text-left flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-foreground truncate">
                        {subject.name}
                      </p>
                      <p className="text-xs text-text-muted">
                        <span className="font-mono font-semibold text-foreground/80">
                          {subject.code}
                        </span>{' '}
                        · {subject.subject_type === 'lab' ? 'Lab' : 'Theory'} ·{' '}
                        {subject.units.length} chapters · {subjectTopicCount} topics
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-text-muted shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />
                    )}
                  </button>
                </div>

                {/* Units / Chapters */}
                {isExpanded && (
                  <div className="border-t border-border px-4 py-3 space-y-2.5 bg-background/60">
                    {subject.units.map((unit, uIdx) => {
                      const unitKey = `${sIdx}-${uIdx}`
                      const isUnitExpanded = Boolean(expandedUnits[unitKey])
                      const selectedInUnit = unit.topics.filter((t) => t.selected).length

                      return (
                        <div
                          key={unitKey}
                          className="rounded-xl border border-border bg-card overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUnits((prev) => ({
                                ...prev,
                                [unitKey]: !prev[unitKey],
                              }))
                            }
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 transition-colors"
                          >
                            <span className="text-xs font-bold text-foreground truncate">
                              {unit.name}
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-mono font-semibold text-text-muted bg-surface-2 px-2 py-0.5 rounded-md border border-border/60">
                                {selectedInUnit}/{unit.topics.length}
                              </span>
                              {isUnitExpanded ? (
                                <ChevronDown className="w-4 h-4 text-text-muted" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-text-muted" />
                              )}
                            </span>
                          </button>

                          {isUnitExpanded && (
                            <div className="border-t border-border/70 px-3.5 py-2.5 space-y-2 bg-surface/40">
                              {unit.topics.map((topic, tIdx) => (
                                <label
                                  key={`${unitKey}-${tIdx}`}
                                  className="flex items-start gap-2.5 py-1 px-1.5 rounded-lg hover:bg-surface-2/50 cursor-pointer transition-colors"
                                >
                                  <input
                                    type="checkbox"
                                    checked={topic.selected}
                                    onChange={() =>
                                      toggleTopicSelected(sIdx, uIdx, tIdx)
                                    }
                                    className="mt-0.5 h-4 w-4 rounded border-border accent-primary cursor-pointer shrink-0"
                                  />
                                  <span
                                    className={`text-xs leading-relaxed flex-1 ${
                                      topic.selected
                                        ? 'text-foreground'
                                        : 'text-text-muted line-through'
                                    }`}
                                  >
                                    {topic.name}
                                  </span>
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // ── Empty upload dropzone state ───────────────────────────────────
  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-7 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-primary bg-primary/10'
            : 'border-border hover:border-primary/60 bg-surface/50 hover:bg-surface'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="space-y-3">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto text-primary">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-foreground">
              Upload Your Syllabus PDF
            </h4>
            <p className="text-xs text-text-muted mt-1 leading-relaxed">
              Drop a single-subject or full-semester PDF here. We&apos;ll automatically organize it into{' '}
              <span className="text-foreground font-medium">Subjects</span>,{' '}
              <span className="text-foreground font-medium">Chapters/Units</span>, and{' '}
              <span className="text-foreground font-medium">Topics</span>.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-2 border border-border text-[11px] text-text-muted">
            <FileText className="w-3 h-3 text-primary" />
            <span>PDF only · Up to 15 MB</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
