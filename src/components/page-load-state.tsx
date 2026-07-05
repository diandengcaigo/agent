'use client'

import { Loader2 } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'

import { cn } from '@/lib/utils'

gsap.registerPlugin(useGSAP)

type PageLoadStateProps = {
  eyebrow: string
  title: string
  description: string
  metrics: Array<{
    label: string
    value: string
    detail: string
  }>
  children: ReactNode
  className?: string
}

export function PageLoadState({
  eyebrow,
  title,
  description,
  metrics,
  children,
  className,
}: PageLoadStateProps) {
  const rootRef = useRef<HTMLDivElement>(null)

  useGSAP(
    () => {
      const root = rootRef.current
      if (!root) return
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const eyebrow = root.querySelector<HTMLElement>('[data-page-load-eyebrow]')
      const title = root.querySelector<HTMLElement>('[data-page-load-title]')
      const description = root.querySelector<HTMLElement>('[data-page-load-description]')
      const metrics = root.querySelectorAll<HTMLElement>('[data-page-load-metric]')
      const body = root.querySelector<HTMLElement>('[data-page-load-body]')
      const shine = root.querySelector<HTMLElement>('[data-page-load-shine]')

      const tl = gsap.timeline({ defaults: { ease: 'back.out(1.6)' } })
      tl.fromTo(root, { opacity: 0, y: 14, scale: 0.98 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power3.out' }, 0)
      if (eyebrow) tl.fromTo(eyebrow, { opacity: 0, y: 4, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.28 }, 0.06)
      if (title) tl.fromTo(title, { opacity: 0, y: 8, filter: 'blur(6px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.32 }, 0.1)
      if (description) tl.fromTo(description, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.3 }, 0.14)
      if (metrics.length > 0) {
        tl.fromTo(metrics, { opacity: 0, y: 10, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, stagger: 0.06, ease: 'back.out(1.2)' }, 0.2)
      }
      if (body) tl.fromTo(body, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.26)
      if (shine) {
        gsap.to(shine, {
          xPercent: 360,
          duration: 4.2,
          repeat: -1,
          ease: 'sine.inOut',
        })
      }
    },
    { scope: rootRef },
  )

  return (
    <div
      ref={rootRef}
      role="status"
      aria-busy="true"
      className={cn('surface-panel-strong relative overflow-hidden rounded-[30px] p-5 md:p-6', className)}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_14%,rgba(51,112,255,0.12),transparent_30%),radial-gradient(circle_at_86%_0%,rgba(94,210,255,0.08),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.36),transparent_18%,transparent_82%,rgba(15,23,42,0.03))] dark:bg-[radial-gradient(circle_at_14%_14%,rgba(51,112,255,0.16),transparent_30%),radial-gradient(circle_at_86%_0%,rgba(94,210,255,0.12),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.04),transparent_18%,transparent_82%,rgba(0,0,0,0.12))]" />
      <div data-page-load-shine className="pointer-events-none absolute inset-y-0 left-[-40%] w-[30%] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.22),transparent)] opacity-0 blur-2xl dark:bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.12),transparent)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/30 to-transparent" />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div data-page-load-eyebrow className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-[10px] uppercase tracking-[0.24em] text-primary shadow-sm">
              {eyebrow}
            </div>
            <div data-page-load-title className="mt-3 text-base font-semibold tracking-tight md:text-[1.05rem]">{title}</div>
            <p data-page-load-description className="mt-1 max-w-3xl text-xs leading-6 text-muted-foreground md:text-sm">{description}</p>
          </div>
          <div className="surface-panel-soft flex items-center gap-2 rounded-full px-3 py-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground shadow-sm">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
            Hydrating
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <div key={metric.label} data-page-load-metric className="surface-panel-soft rounded-[22px] px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{metric.label}</div>
              <div className="mt-2 text-sm font-semibold">{metric.value}</div>
              <div className="mt-1 text-xs leading-5 text-muted-foreground">{metric.detail}</div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted/70">
                <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-sky-400 via-primary to-indigo-500" />
              </div>
            </div>
          ))}
        </div>

        <div data-page-load-body className="mt-5 surface-panel rounded-[24px] p-3 md:p-4">{children}</div>
      </div>
    </div>
  )
}
