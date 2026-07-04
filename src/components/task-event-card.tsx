'use client'

import type { TaskEvent } from '@/shared/types'

import { describeTaskEventForAudit, type TaskEventAuditTone } from './task-event-audit'

export function TaskEventCard({ event }: { event: TaskEvent }) {
  const audit = describeTaskEventForAudit(event)

  return (
    <div
      className={`rounded-[22px] border bg-background/85 px-3 py-2 text-xs shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${toneClass(audit.tone)}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium leading-5">{audit.title}</div>
          {audit.summary ? (
            <p className="mt-1 line-clamp-2 text-muted-foreground leading-5">{audit.summary}</p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full border border-border/60 bg-background/85 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm">
          seq {event.sequence}
        </span>
      </div>
      {audit.metadata.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {audit.metadata.slice(0, 5).map((item) => (
            <span
              key={`${item.label}:${item.value}`}
              title={`${item.label}: ${item.value}`}
              className="max-w-[220px] truncate rounded-full border border-border/60 bg-background/80 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm"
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
