import Link from 'next/link'
import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'
import styles from './v7-decor.module.css'

export function V7Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06101c] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />
      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
    </div>
  )
}

export function V7HeroPanel({
  kicker,
  title,
  titleAccent,
  summary,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
  metrics,
  sideTitle,
  sideItems,
  sideCountLabel = 'items',
  sideStats,
}: {
  kicker: string
  title: string
  titleAccent?: string
  summary: string
  primaryHref: string
  primaryLabel: string
  secondaryHref: string
  secondaryLabel: string
  metrics: Array<{ label: string; value: string; hint: string }>
  sideTitle: string
  sideItems: string[]
  sideCountLabel?: string
  sideStats: Array<{ label: string; value: string; hint: string }>
}) {
  return (
    <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
      <div className="relative grid gap-8 px-6 py-7 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-8">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-amber-200">
            {kicker}
          </div>
          <h1 className="mt-5 max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
            {title}
            {titleAccent ? <span className="text-amber-200"> {titleAccent}</span> : null}
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">{summary}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={primaryHref}
              className="inline-flex items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/12 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/18"
            >
              {primaryLabel}
            </Link>
            <Link
              href={secondaryHref}
              className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>

        <div className="grid gap-4">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">{sideTitle}</span>
              <span className="rounded-full border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200">
                {sideItems.length} {sideCountLabel}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {metrics.map((metric) => (
                <div key={metric.label} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{metric.label}</div>
                  <div className="mt-2 text-3xl font-semibold text-white">{metric.value}</div>
                  <div className="mt-1 text-xs text-slate-300">{metric.hint}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.03))] p-4">
            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Shortcuts</div>
            <div className="mt-4 grid gap-2">
              {sideItems.map((item) => (
                <div key={item} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200">
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {sideStats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{stat.label}</div>
                <div className="mt-2 text-xl font-semibold text-white">{stat.value}</div>
                <div className="mt-1 text-xs text-slate-300">{stat.hint}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function V7SectionPanel({
  kicker,
  title,
  summary,
  children,
  className,
}: {
  kicker: string
  title: string
  summary: string
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'mt-8 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]',
        className,
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{kicker}</div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{summary}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}
