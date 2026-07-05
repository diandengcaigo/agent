import Link from 'next/link'
import { type ReactNode } from 'react'

import { PageLoadState } from '@/components/page-load-state'

type ConsoleMetric = {
  label: string
  value: string
  detail: string
}

type ConsoleAction = {
  href: string
  label: string
  tone?: 'primary' | 'soft'
}

type ConsoleJump = {
  href: string
  label: string
}

type ConsolePageShellProps = {
  eyebrow: string
  title: string
  description: string
  metrics: ConsoleMetric[]
  actions?: ConsoleAction[]
  jumpLinks?: ConsoleJump[]
  chips?: string[]
  note?: string
  children: ReactNode
  className?: string
}

export function ConsolePageShell({
  eyebrow,
  title,
  description,
  metrics,
  actions = [],
  jumpLinks = [],
  chips = [],
  note,
  children,
  className,
}: ConsolePageShellProps) {
  return (
    <PageLoadState
      eyebrow={eyebrow}
      title={title}
      description={description}
      metrics={metrics}
      className={className}
    >
      <div className="flex flex-col gap-4">
        {chips.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <span
                key={chip}
                className="surface-panel-soft rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground shadow-sm"
              >
                {chip}
              </span>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {actions.map((action) => {
            const toneClass =
              action.tone === 'primary'
                ? 'border-primary/20 bg-primary text-primary-foreground shadow-md shadow-primary/15 hover:-translate-y-0.5 hover:brightness-105'
                : 'surface-panel-soft text-muted-foreground hover:-translate-y-0.5 hover:bg-primary/5 hover:text-foreground'

            return (
              <Link
                key={action.href}
                href={action.href}
                className={`rounded-full px-4 py-2 text-sm transition ${toneClass}`}
              >
                {action.label}
              </Link>
            )
          })}
        </div>

        {jumpLinks.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Jump to</span>
            {jumpLinks.map((jump) => (
              <Link
                key={jump.href}
                href={jump.href}
                className="rounded-full border border-border/70 bg-background/80 px-3 py-1 text-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                {jump.label}
              </Link>
            ))}
          </div>
        ) : null}

        {note ? <p className="max-w-3xl text-xs leading-6 text-muted-foreground sm:text-sm">{note}</p> : null}
      </div>

      <div className="mt-4 surface-panel rounded-[24px] p-3 md:p-4">{children}</div>
    </PageLoadState>
  )
}
