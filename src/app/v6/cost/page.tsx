import { isV6Enabled } from '@/config/v6-features'
import { getCostSnapshot } from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default function FinOpsPage() {
  const enabled = isV6Enabled('finops3')
  const snapshot = getCostSnapshot()
  const summaryCards: Array<{
    label: string
    summary: { totalCost: number; recordCount: number } | null
  }> = [
    { label: 'Tenant', summary: snapshot.tenantSummary },
    { label: 'Project', summary: snapshot.projectSummary },
    { label: 'Agent', summary: snapshot.agentSummary },
  ]

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">FinOps 3.0</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里能直接录入资源用量并查看租户、项目和 Agent 的成本汇总，不再只是预算说明。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Record usage</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="cost" />
            <input type="hidden" name="action" value="record" />
            <input type="hidden" name="returnTo" value="/v6/cost" />
            <label className="grid gap-1 text-sm">
              Tenant ID
              <input name="tenantId" defaultValue="tenant-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Project ID
              <input name="projectId" defaultValue="project-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Agent ID
              <input name="usageAgentId" defaultValue="agent-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Resource
              <input name="resourceName" defaultValue="llm" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-sm">
                Amount
                <input name="amount" type="number" step="0.01" defaultValue="50" className="rounded-lg border bg-background px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">
                Cost
                <input name="cost" type="number" step="0.01" defaultValue="0.25" className="rounded-lg border bg-background px-3 py-2" />
              </label>
            </div>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Record usage</button>
          </form>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Cost snapshot</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {summaryCards.map(({ label, summary }) => (
              <article key={label} className="rounded-xl border p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
                <div className="mt-2 text-2xl font-semibold">
                  {summary ? summary.totalCost.toFixed(2) : 'n/a'}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary ? `${summary.recordCount} record(s)` : 'No data in window'}
                </p>
              </article>
            ))}
          </div>

          <h3 className="mt-6 text-lg font-semibold">Project attribution</h3>
          <div className="mt-3 grid gap-2">
            {snapshot.attribution.map((entry) => (
              <article key={entry.entityId} className="rounded-xl border p-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{entry.entityId}</span>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{entry.entityType}</span>
                </div>
                <p className="mt-2 text-muted-foreground">
                  total ${entry.totalCost.toFixed(2)} across {entry.recordCount} record(s)
                </p>
              </article>
            ))}
          </div>

          <h3 className="mt-6 text-lg font-semibold">Recent usage records</h3>
          <div className="mt-3 grid gap-2">
            {snapshot.records.slice(-5).reverse().map((record) => (
              <article key={record.id} className="rounded-xl border p-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs">{record.id}</span>
                  <span>${record.cost.toFixed(2)}</span>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {record.tenantId} / {record.projectId} / {record.agentId} · {record.resource} · {record.amount}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
