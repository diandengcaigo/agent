'use client'

import type { ReactNode } from 'react'
import type {
  ObservabilitySloStatus,
  SecuritySuiteCheck,
  TenantContextCheck,
  AgentEvalGateCheck,
  CapacityHarnessMetric,
  ChaosSuiteCheck,
  PaacAcceptanceRun,
  PaacDossierRun,
  PaacReleaseRun,
} from './types'

export function Panel({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start gap-2">
        <div className="mt-0.5">{icon}</div>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

export function Banner({ tone, children }: { tone: 'error' | 'info'; children: ReactNode }) {
  const classes =
    tone === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : 'border-primary/30 bg-primary/5 text-foreground'
  return <div className={`rounded-md border px-3 py-2 text-sm ${classes}`}>{children}</div>
}

export function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border bg-card px-3 py-2.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}

export function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  )
}

export function StatBlock({ label, value, sublabel }: { label: string; value: number; sublabel: string }) {
  return (
    <div className="rounded-xl border bg-card px-3 py-2.5">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{sublabel}</div>
    </div>
  )
}

export function TraceRow({ label, value, meta }: { label: string; value: string; meta: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-background px-3 py-2 text-sm">
      <div className="min-w-0">
        <div className="truncate font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{meta}</div>
      </div>
      <div className="shrink-0 text-xs text-muted-foreground">{value}</div>
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed px-3 py-3 text-xs text-muted-foreground">{children}</div>
}

export function ToolSliceRow({ title, meta, description, badge }: { title: string; meta: string; description: string; badge: string }) {
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{meta}</div>
        </div>
        <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{badge}</span>
      </div>
      <div className="mt-1 text-xs leading-5 text-muted-foreground">{description}</div>
    </div>
  )
}

function statusBadgeClass(status: string) {
  return status === 'pass'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
    : status === 'warn'
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : status === 'fail'
        ? 'border-red-200 bg-red-50 text-red-700'
        : 'border-border bg-muted text-muted-foreground'
}

function BadgeRow({ title, current, target, status }: { title: string; current: string; target: string; status: string }) {
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{current}</div>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] ${statusBadgeClass(status)}`}>{status}</span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">target: {target}</div>
    </div>
  )
}

export function SloRow({ slo }: { slo: ObservabilitySloStatus }) {
  return <BadgeRow title={slo.title} current={slo.current} target={slo.target} status={slo.status} />
}

export function SecurityCheckRow({ check }: { check: SecuritySuiteCheck }) {
  return <BadgeRow title={check.title} current={check.current} target={check.target} status={check.status} />
}

export function GateCheckRow({ check }: {
  check: {
    title: string
    current: string
    target: string
    status: 'pass' | 'warn' | 'fail' | 'n/a'
    evidence: string[]
  }
}) {
  return <BadgeRow title={check.title} current={check.current} target={check.target} status={check.status} />
}

export function TenantContextRow({ check }: { check: TenantContextCheck }) {
  return <BadgeRow title={check.title} current={check.current} target={check.target} status={check.status} />
}

export function EvalGateRow({ check }: { check: AgentEvalGateCheck }) {
  return <BadgeRow title={check.title} current={check.current} target={check.target} status={check.status} />
}

export function CapacityMetricRow({ metric }: { metric: CapacityHarnessMetric }) {
  return <BadgeRow title={metric.title} current={metric.current} target={metric.target} status={metric.status} />
}

export function ChaosCheckRow({ check }: { check: ChaosSuiteCheck }) {
  return <BadgeRow title={check.title} current={check.current} target={check.target} status={check.status} />
}

export function SupplyChainRow({ name, version, source }: { name: string; version: string; source: 'dependencies' | 'devDependencies' }) {
  return (
    <div className="rounded-lg border bg-background px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="text-xs text-muted-foreground">{source}</div>
        </div>
        <span className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{version}</span>
      </div>
    </div>
  )
}

export function ResultCard({ title, run }: { title: string; run: PaacAcceptanceRun | PaacDossierRun | PaacReleaseRun | null }) {
  return (
    <div className="rounded-md border bg-background px-3 py-2">
      <div className="text-sm font-medium">{title}</div>
      <div className="mt-1 text-xs text-muted-foreground">
        {run ? `${run.projectName} · ${run.passed ? 'passed' : 'blocked'}` : 'Not run'}
      </div>
      {run ? <div className="mt-1 text-xs text-muted-foreground">{run.summary}</div> : null}
    </div>
  )
}

export function TinyLink({ label, path }: { label: string; path: string }) {
  return (
    <div className="rounded-xl border bg-background px-3 py-2.5">
      <div className="text-sm text-muted-foreground">{label}</div>
      <code className="mt-1 block text-[11px] text-muted-foreground">{path}</code>
    </div>
  )
}

export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  const payload = (await response.json().catch(() => ({}))) as T
  if (!response.ok) {
    const error = typeof payload === 'object' && payload && 'error' in payload ? String(payload.error) : response.statusText
    throw new Error(`${url}: ${error}`)
  }
  return payload
}
