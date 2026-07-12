import Link from 'next/link'
import { desc } from 'drizzle-orm'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, schema } from '@/db/client'
import { fetchInternalJson } from '../v8-internal-fetch'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { CommercializationOpsPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

type CostResponse = {
  success: boolean
  summary: {
    totalCostMicros: number
    totalCostDisplay: string
    totalTokensInput: number
    totalTokensOutput: number
    totalTokens: number
    recordCount: number
  }
  costs: Array<{
    id: string
    projectId: string
    provider: string
    model: string
    costMicros: number
    currency: string
    timestamp: number
  }>
}

type BudgetResponse = {
  success: boolean
  total: number
  budgets: Array<{
    id: string
    projectId: string
    name: string
    limitDisplay: string
    usedDisplay: string
    usagePercent: number
    period: string
    enabled: boolean
  }>
}

export default async function V8CommercializationPage() {
  const [settlements, costs, budgets] = await Promise.all([
    db.query.settlementRecords.findMany({ orderBy: [desc(schema.settlementRecords.updatedAt)], limit: 12 }),
    fetchInternalJson<CostResponse>('/api/billing/costs'),
    fetchInternalJson<BudgetResponse>('/api/billing/budgets'),
  ])

  const summary = summarizeSettlementStatus(settlements)
  const settlementSummaries = settlements.map((settlement) => ({
    id: settlement.id,
    partnerName: settlement.partnerName,
    status: settlement.status,
    meshRouteId: settlement.meshRouteId,
  }))
  const budgetSummaries = budgets.budgets.map((budget) => ({
    id: budget.id,
    projectId: budget.projectId,
    name: budget.name,
    period: budget.period,
  }))

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP10"
        title="Commercialization"
        titleAccent="is live"
        summary="Commercialization now has real settlement, cost, and budget evidence. The customer delivery chain is queryable and tied to the release artifacts."
        primaryHref="/v8/docs/customer-ready-pack"
        primaryLabel="Open customer pack"
        secondaryHref="/v8/docs/signed-package-archive"
        secondaryLabel="Open signed archive"
        metrics={[
          { label: 'Settlements', value: String(summary.total), hint: `${summary.byStatus.issued ?? 0} issued` },
          { label: 'Costs', value: String(costs.summary.recordCount), hint: costs.summary.totalCostDisplay },
          { label: 'Budgets', value: String(budgets.total), hint: 'guardrails visible' },
        ]}
        sideTitle="Commercial chain"
        sideItems={[
          'Settlement records link usage to partners.',
          'Budgets and cost records stay queryable.',
          'Customer-ready pack and signed archive remain the release anchor.',
        ]}
        sideStats={[
          { label: 'Pack', value: '/v8/docs/customer-ready-pack', hint: 'delivery bundle' },
          { label: 'Archive', value: '/v8/docs/signed-package-archive', hint: 'customer reference' },
          { label: 'Finance', value: '/api/billing/budgets', hint: 'budget guardrails' },
        ]}
      />

      <V8SectionPanel kicker="Actions" title="Commercial operations" summary="Settlement and budget records can be created and updated from this page.">
        <CommercializationOpsPanel settlements={settlementSummaries} budgets={budgetSummaries} />
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-2">
        <V8SectionPanel kicker="Usage" title="Settlement ledger" summary="Partner usage is tied to a durable ledger that can be queried from the runtime.">
          <div className="grid gap-4 md:grid-cols-2">
            {settlements.map((settlement) => (
              <Card key={settlement.id} className="border-white/10 bg-white/5 text-slate-50">
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-base">{settlement.partnerName}</CardTitle>
                      <CardDescription className="text-slate-300">{settlement.meshRouteId ?? 'unlinked route'}</CardDescription>
                    </div>
                    <Badge variant="outline" className="border-white/15 text-slate-200">
                      {settlement.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-slate-300">
                  <div>Usage units: {settlement.usageUnits}</div>
                  <div>Amount: {(settlement.amountMicros / 1_000_000).toFixed(6)} {settlement.currency}</div>
                  <div>Updated: {new Date(settlement.updatedAt).toLocaleString()}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Finance" title="Cost and budget" summary="Commercialization needs cost transparency and budget control, not just packaging.">
          <div className="grid gap-4">
            {budgets.budgets.slice(0, 4).map((budget) => (
              <div key={budget.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{budget.period}</div>
                    <div className="mt-1 text-base font-semibold text-white">{budget.name}</div>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {budget.enabled ? 'enabled' : 'disabled'}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Limit {budget.limitDisplay} · used {budget.usedDisplay} · {budget.usagePercent.toFixed(2)}%
                </p>
              </div>
            ))}

            <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Cost summary</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {costs.summary.totalCostDisplay} across {costs.summary.recordCount} records and {costs.summary.totalTokens.toLocaleString('en-US')} tokens.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/api/billing/costs" className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                  View costs API
                </Link>
                <Link href="/api/billing/budgets" className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                  View budgets API
                </Link>
              </div>
            </div>
          </div>
        </V8SectionPanel>
      </div>
    </V8Shell>
  )
}

function summarizeSettlementStatus(settlements: Array<{ status: string }>) {
  return settlements.reduce(
    (acc, settlement) => ({
      total: acc.total + 1,
      byStatus: {
        ...acc.byStatus,
        [settlement.status]: (acc.byStatus[settlement.status] ?? 0) + 1,
      },
    }),
    { total: 0, byStatus: {} as Record<string, number> },
  )
}
