'use client'

import { useState } from 'react'

export interface HeatmapDay {
  dateLabel: string
  mins: number
}

export function RevisionHeatmap({ days }: { days: HeatmapDay[] }) {
  const [hoveredDay, setHoveredDay] = useState<HeatmapDay | null>(null)
  const totalCols = Math.ceil(days.length / 7)

  const formatDuration = (mins: number) => {
    if (mins <= 0) return 'No study logged'
    const h = Math.floor(mins / 60)
    const m = mins % 60
    if (h === 0) return `${m}m studied`
    return m > 0 ? `${h}h ${m}m studied` : `${h}h studied`
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Revision Consistency</h2>
          <p className="text-xs text-text-muted mt-0.5">
            {hoveredDay ? (
              <span className="text-foreground font-medium tabular-nums">
                {hoveredDay.dateLabel} — {formatDuration(hoveredDay.mins)}
              </span>
            ) : (
              'Daily study activity over the past 180 days (hover any square for details)'
            )}
          </p>
        </div>

        {/* Intensity Legend */}
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span>Less</span>
          <span className="w-3.5 h-3.5 rounded-[3px] bg-surface-2 border border-border/60" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-primary/25" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-primary/50" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-primary/75" />
          <span className="w-3.5 h-3.5 rounded-[3px] bg-primary" />
          <span>More</span>
        </div>
      </div>

      {/* Generous padding + edge-aware tooltip placement so tooltips never clip */}
      <div className="w-full overflow-x-auto py-3">
        <div className="min-w-max px-1 py-6">
          <div className="grid grid-rows-7 grid-flow-col gap-1.5 w-max">
            {days.map((day, i) => {
              const row = i % 7
              const col = Math.floor(i / 7)

              let cellClass = 'bg-surface-2 border border-border/50'
              if (day.mins >= 120) cellClass = 'bg-primary'
              else if (day.mins >= 60) cellClass = 'bg-primary/75'
              else if (day.mins >= 30) cellClass = 'bg-primary/50'
              else if (day.mins > 0) cellClass = 'bg-primary/25'

              // Edge-aware tooltip placement:
              // - Top 2 rows open BELOW the cell so they never clip at top
              // - Left 4 columns align left-0 so they never clip at left
              // - Right 4 columns align right-0 so they never clip at right
              const verticalPos = row < 2 ? 'top-full mt-2' : 'bottom-full mb-2'
              const horizontalPos =
                col < 4
                  ? 'left-0'
                  : col >= totalCols - 4
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2'

              return (
                <div
                  key={i}
                  tabIndex={0}
                  onMouseEnter={() => setHoveredDay(day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onFocus={() => setHoveredDay(day)}
                  onBlur={() => setHoveredDay(null)}
                  className={`w-3.5 h-3.5 rounded-[3px] transition-transform duration-150 hover:scale-125 focus:scale-125 hover:z-20 focus:z-20 cursor-pointer relative group focus:outline-none ${cellClass}`}
                >
                  <div
                    className={`absolute ${verticalPos} ${horizontalPos} bg-popover text-popover-foreground text-xs py-1 px-2.5 rounded-md opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 border border-border shadow-lg font-medium tabular-nums`}
                  >
                    {day.mins > 0
                      ? `${Math.floor(day.mins / 60)}h ${day.mins % 60}m`
                      : '0m'}{' '}
                    · {day.dateLabel}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
