'use client'

import { DollarSign, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

interface CostRecord {
  id: string
  projectId: string
  agentRunId: string | null
  provider: string
  model: string
  tokens: number
  cost: number
  timestamp: number
}

interface BudgetRecord {
  id: string
  projectId: string
  budget: number
  spent: number
  period: string
}

interface CostsResponse {
  costs: CostRecord[]
}

interface BudgetsResponse {
  budgets: BudgetRecord[]
}

export default function BillingPage() {
  const [costs, setCosts] = useState<CostRecord[]>([])
  const [budgets, setBudgets] = useState<BudgetRecord[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [c, b] = await Promise.all([
      fetch('/api/billing/costs').then((r) => r.ok ? r.json() : null),
      fetch('/api/billing/budgets').then((r) => r.ok ? r.json() : null),
    ])
    setCosts((c as CostsResponse)?.costs ?? [])
    setBudgets((b as BudgetsResponse)?.budgets ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { void fetchData() }, [fetchData])

  const totalCost = costs.reduce((s, c) => s + (c.cost ?? 0), 0)
  const totalTokens = costs.reduce((s, c) => s + (c.tokens ?? 0), 0)

  return (
    <main className="h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between border-b pb-4">
          <div>
            <h1 className="text-2xl font-semibold">Billing & Cost</h1>
            <p className="mt-1 text-sm text-muted-foreground">Usage costs, budgets, and provider spend tracking.</p>
          </div>
          <Link href="/management" className="text-sm text-muted-foreground underline-offset-2 hover:underline">&larr; Back to Management</Link>
        </header>

        {loading ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
        ) : costs.length === 0 && budgets.length === 0 ? (
          <div className="flex h-40 items-center justify-center rounded-xl border bg-card text-sm text-muted-foreground">No billing data recorded yet.</div>
        ) : (
          <>
            {/* Summary cards */}
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <DollarSign className="size-4" />
                  <span className="text-xs font-medium">Total Cost</span>
                </div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">${(totalCost ?? 0).toFixed(4)}</div>
              </div>
              <div className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="text-xs font-medium text-muted-foreground">Total Tokens</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{totalTokens.toLocaleString()}</div>
              </div>
              <div className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="text-xs font-medium text-muted-foreground">Budgets</div>
                <div className="mt-1 text-2xl font-semibold tabular-nums">{budgets.length}</div>
              </div>
            </section>

            {/* Budgets */}
            {budgets.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold">Budgets</h2>
                <div className="grid gap-2">
                  {budgets.map((b) => {
                    const pct = b.budget > 0 ? (b.spent / b.budget) * 100 : 0
                    return (
                      <div key={b.id} className="flex items-center gap-4 rounded-lg border p-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{b.projectId}</span>
                            <span className="text-[11px] text-muted-foreground">{b.period}</span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className={`h-full rounded-full transition-all ${pct > 90 ? 'bg-red-500' : pct > 70 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                            </div>
                            <span className="text-xs tabular-nums text-muted-foreground">${(b.spent ?? 0).toFixed(2)} / ${(b.budget ?? 0).toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}

            {/* Cost records */}
            {costs.length > 0 && (
              <section className="rounded-xl border bg-card p-5 shadow-sm">
                <h2 className="mb-3 text-sm font-semibold">Cost Records</h2>
                <div className="grid gap-1.5">
                  {costs.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
                      <code className="text-[11px] text-muted-foreground">{c.provider}/{c.model}</code>
                      <span className="text-xs tabular-nums text-muted-foreground">{(c.tokens ?? 0).toLocaleString()} tokens</span>
                      <span className="ml-auto text-xs font-medium tabular-nums">${(c.cost ?? 0).toFixed(6)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <button type="button" onClick={() => void fetchData()} className="self-start rounded-md border px-3 py-1.5 text-xs transition hover:bg-accent">Refresh</button>
          </>
        )}
      </div>
    </main>
  )
}
