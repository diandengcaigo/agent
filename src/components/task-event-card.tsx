'use client'

import type { TaskEvent } from '@/shared/types'

import { describeTaskEventForAudit, type TaskEventAuditTone } from './task-event-audit'

export function TaskEventCard({ event }: { event: TaskEvent }) {
  const audit = describeTaskEventForAudit(event)

  return (
    <div className={`rounded-md border bg-card px-3 py-2 text-xs ${toneClass(audit.tone)}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{audit.title}</span>
        <span className="text-[10px] text-muted-foreground">seq {event.sequence}</span>
      </div>
      {audit.summary ? <p className="mt-1 line-clamp-2 text-muted-foreground">{audit.summary}</p> : null}
      {audit.metadata.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {audit.metadata.slice(0, 5).map((item) => (
            <span
              key={`${item.label}:${item.value}`}
              title={`${item.label}: ${item.value}`}
              className="max-w-[220px] truncate rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
            >
              {item.label}: {item.value}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function toneClass(tone: TaskEventAuditTone): string {
  switch (tone) {
    case 'success':
      return 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/20'
    case 'warning':
      return 'border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20'
    case 'danger':
      return 'border-red-200 bg-red-50/70 dark:border-red-900/40 dark:bg-red-950/20'
    case 'info':
      return 'border-sky-200 bg-sky-50/70 dark:border-sky-900/40 dark:bg-sky-950/20'
    case 'neutral':
      return ''
  }
}
