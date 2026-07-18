'use client'

import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

interface GateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

interface DeploySummary {
  chartScaffoldReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  releaseFlowReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
  checks: GateCheck[]
}

interface GateSummary {
  chartScaffoldReady: boolean
  templateScaffoldReady: boolean
  helmCliReady: boolean
  renderPathReady: boolean
  deployPathReady: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: GateCheck[]
  evidence: string[]
}

const STATUS_ICON = {
  pass: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50 border-green-200' },
  warn: { icon: Loader2, color: 'text-amber-500', bg: 'bg-amber-50 border-amber-200' },
  fail: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50 border-red-200' },
  'n/a': { icon: XCircle, color: 'text-gray-300', bg: 'bg-gray-50 border-gray-200' },
}

function CheckRow({ check }: { check: GateCheck }) {
  const st = STATUS_ICON[check.status] ?? STATUS_ICON['n/a']
  const Icon = st.icon
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-3 ${st.bg}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${st.color}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{check.title}</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            check.status === 'pass' ? 'bg-green-100 text-green-800' :
            check.status === 'warn' ? 'bg-amber-100 text-amber-800' :
            check.status === 'fail' ? 'bg-red-100 text-red-800' :
            'bg-gray-100 text-gray-400'
          }`}>{check.status}</span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">target: {check.target}</p>
        <p className="text-xs text-muted-foreground">current: {check.current}</p>
        {check.evidence.length > 0 && (
          <details className="mt-1">
            <summary className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground">evidence</summary>
            <pre className="mt-1 max-h-20 overflow-auto rounded bg-background p-2 text-[10px]">{check.evidence.join('\n')}</pre>
          </details>
        )}
      </div>
    </div>
  )
}

export default function HelmChartPage() {
  const [deploy, setDeploy] = useState<DeploySummary | null>(null)
  const [gate, setGate] = useState<GateSummary | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [d, g] = await Promise.all([
      fetch('/api/helm-chart-deploy').then((r) => r.ok ? r.json() : null),
      fetch('/api/helm-chart-gate').then((r) => r.ok ? r.json() : null),
    ])
    setDeploy(d as DeploySummary | null)
    setGate(g as GateSummary | null)
    setLoading(false)
  }, [])

  useEffect(() => { void fetchData() }, [fetchData])

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold">Helm Chart</h1>
            <p className="mt-1 text-sm text-muted-foreground">Deploy & gate readiness — <code className="rounded bg-muted px-1.5 py-0.5 text-xs">charts/agenthub</code></p>
          </div>
          <Link href="/management" className="text-sm text-muted-foreground underline-offset-2 hover:underline">&larr; Back to Management</Link>
        </header>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : !deploy && !gate ? (
          <div className="flex h-40 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">No chart scaffold found at <code className="mx-1 rounded bg-muted px-1.5 py-0.5 text-xs">charts/agenthub</code>.</div>
        ) : (
          <>
            {/* Deploy summary */}
            {deploy && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold">Deploy Summary</h2>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <ReadyBadge label="Chart Scaffold" ok={deploy.chartScaffoldReady} />
                  <ReadyBadge label="Render Path" ok={deploy.renderPathReady} />
                  <ReadyBadge label="Deploy Path" ok={deploy.deployPathReady} />
                  <ReadyBadge label="Release Flow" ok={deploy.releaseFlowReady} />
                </div>
                {deploy.controls.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {deploy.controls.map((c) => <code key={c} className="rounded bg-muted px-1.5 py-0.5 text-[10px]">{c}</code>)}
                  </div>
                )}
                <div className="grid gap-2">{deploy.checks.map((c) => <CheckRow key={c.id} check={c} />)}</div>
              </section>
            )}

            {/* Gate summary */}
            {gate && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold">Gate Readiness</h2>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <ReadyBadge label="Chart Scaffold" ok={gate.chartScaffoldReady} />
                  <ReadyBadge label="Template Scaffold" ok={gate.templateScaffoldReady} />
                  <ReadyBadge label="helm CLI" ok={gate.helmCliReady} />
                  <ReadyBadge label="Render Path" ok={gate.renderPathReady} />
                  <ReadyBadge label="Deploy Path" ok={gate.deployPathReady} />
                </div>
                <p className="mb-3 text-xs text-muted-foreground">{gate.passedSignals}/{gate.totalSignals} signals passed · {gate.failedSignals} failed</p>
                <div className="grid gap-2">{gate.checks.map((c) => <CheckRow key={c.id} check={c} />)}</div>
              </section>
            )}

            <button type="button" onClick={() => void fetchData()} className="self-start rounded-md border px-3 py-1.5 text-xs transition hover:bg-accent">Refresh</button>
          </>
        )}
      </div>
    </main>
  )
}

function ReadyBadge({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className={`rounded-lg border p-3 text-center ${ok ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
      <div className={`text-lg font-bold ${ok ? 'text-green-600' : 'text-gray-400'}`}>{ok ? '✓' : '—'}</div>
      <div className="mt-0.5 text-[11px] text-muted-foreground">{label}</div>
    </div>
  )
}
