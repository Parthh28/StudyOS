'use client'

import { useEffect, useState } from 'react'

interface PageLoaderProps {
  label?: string
}

export function PageLoader({ label = 'Loading...' }: PageLoaderProps) {
  const [progress, setProgress] = useState(12)

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 94) return prev
        const step = prev < 50 ? 11 : prev < 78 ? 6 : 2
        return Math.min(94, prev + step)
      })
    }, 140)

    return () => clearInterval(interval)
  }, [])

  const radius = 26
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - progress / 100)

  return (
    <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] p-6">
      <div className="flex flex-col items-center gap-3.5">
        <div className="relative w-16 h-16 flex items-center justify-center">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="var(--surface-2)"
              strokeWidth="4.5"
            />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-200 ease-out"
            />
          </svg>
          <span className="absolute text-xs font-semibold tabular-nums text-foreground">
            {progress}%
          </span>
        </div>
        <p className="text-sm font-medium text-text-muted">{label}</p>
      </div>
    </div>
  )
}
