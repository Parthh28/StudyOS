'use client'

import { useSyncExternalStore } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

type ChartDataPoint = {
  name: string
  hours: number
}

const emptySubscribe = () => () => {}

export function StudyTrendsChart({ data }: { data: ChartDataPoint[] }) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )

  if (!isMounted) {
    return <div className="w-full h-full min-h-[260px]" aria-hidden="true" />
  }

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={260}>
      <AreaChart data={data} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}>
        <defs>
          <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="var(--border)"
          strokeOpacity={0.7}
        />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }}
          dy={10}
          minTickGap={28}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 600 }}
          tickFormatter={(value) => `${value}h`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--popover)',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            color: 'var(--popover-foreground)',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
            fontSize: '12px',
          }}
          itemStyle={{ color: 'var(--primary)', fontWeight: 700 }}
          formatter={(value: unknown) => [`${value ?? 0} hours`, 'Study Time']}
          labelStyle={{ color: 'var(--text-muted)', marginBottom: '4px', fontWeight: 600 }}
        />
        <Area
          type="monotone"
          dataKey="hours"
          stroke="var(--primary)"
          strokeWidth={2.5}
          fillOpacity={1}
          fill="url(#colorHours)"
          activeDot={{
            r: 5,
            fill: 'var(--primary)',
            stroke: 'var(--card)',
            strokeWidth: 2,
          }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
