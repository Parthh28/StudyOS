'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { TodoList } from './todo-list'

export function DashboardPlanMyDay({ 
  nextSubjectId, 
  initialTodos 
}: { 
  nextSubjectId?: string
  initialTodos: any[] 
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
        <Link
          href={`/dashboard?timer=open${nextSubjectId ? `&subjectId=${nextSubjectId}` : ''}`}
          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-transparent hover:bg-surface-2 border border-border/80 text-text-muted hover:text-foreground text-xs font-medium inline-flex items-center justify-center transition-colors"
        >
          Start session
        </Link>
        <button 
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-card hover:bg-surface-2 border border-border text-foreground text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          Plan today&apos;s day
          {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-text-muted" />}
        </button>
      </div>

      {isOpen && (
        <div className="animate-fade-in-up mt-2 w-full max-w-2xl">
          <TodoList initialTodos={initialTodos} />
        </div>
      )}
    </div>
  )
}
