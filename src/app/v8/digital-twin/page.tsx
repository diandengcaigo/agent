import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { fetchInternalJson } from '../v8-internal-fetch'
import { DigitalTwinOpsPanel } from '../v8-write-panels'
import type { AutoRouterSnapshot } from '@/server/auto-router-service'
import type { ProtocolLabSnapshot } from '@/server/protocol-lab-service'
import type { SovereignDataSnapshot } from '@/server/sovereign-data-service'

export const dynamic = 'force-dynamic'

type CostResponse = {
  success: boolean
  costs: Array<{
    id: string
    projectId: string
    provider: string
    model: string
    tokensInput: number
    tokensOutput: number
    costMicros: number
    currency: string
    timestamp: number
  }>
  summary: {
    totalCostMicros: number
    totalCostDisplay: string
    totalTokensInput: number
    totalTokensOutput: number
    totalTokens: number
    recordCount: number
  }
}

type BudgetResponse = {
  success: boolean
  budgets: Array<{
    id: string
    projectId: string
    name: string
    limitMicros: number
    limitDisplay: string
    usedMicros: number
    usedDisplay: string
    usagePercent: number
    period: string
    alertThreshold: number
    enabled: boolean
  }>
  total: number
}

type SettlementResponse = {
  settlements: Array<{
    id: string
    partnerName: string
    status: string
    meshRouteId: string | null
    usageUnits: number
    amountMicros: number
    currency: string
    updatedAt: number
  }>
  summary: { total: number; byStatus: Record<string, number> }
}

export default async function V8DigitalTwinPage() {
  const [protocolLab, autoRouter, sovereignData, billingCosts, billingBudgets, settlements] = await Promise.all([
    fetchInternalJson<ProtocolLabSnapshot>('/api/v7/protocol-lab'),
    fetchInternalJson<AutoRouterSnapshot>('/api/v7/auto-router'),
    fetchInternalJson<SovereignDataSnapshot>('/api/v7/sovereign-data'),
    fetchInternalJson<CostResponse>('/api/billing/costs'),
    fetchInternalJson<BudgetResponse>('/api/billing/budgets'),
    fetchInternalJson<SettlementResponse>('/api/v7/settlement'),
  ])

  const latestCosts = billingCosts.costs.slice(0, 4)
  const latestExperiments = protocolLab.experiments.slice(0, 6)
  const latestRoutes = autoRouter.routes.slice(0, 5)
  const latestPolicies = sovereignData.policies.slice(0, 5)
  const latestSettlements = settlements.settlements.slice(0, 5)
  const routeSummaries = autoRouter.routes.map((route) => ({
    id: route.id,
    pathLabel: route.pathLabel,
    routingMode: route.routingMode,
    status: route.status,
  }))
  const settlementSummaries = settlements.settlements.map((settlement) => ({
    id: settlement.id,
    partnerName: settlement.partnerName,
    status: settlement.status,
    meshRouteId: settlement.meshRouteId,
  }))
  const budgetSummaries = billingBudgets.budgets.map((budget) => ({
    id: budget.id,
    projectId: budget.projectId,
    name: budget.name,
    period: budget.period,
  }))

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP5"
        title="Enterprise digital twin"
        titleAccent="is live"
        summary="The digital twin is now a queryable operational model built from protocol lab, routing, sovereign data, billing, and settlement surfaces."
        primaryHref="/v8/industry-packs"
        primaryLabel="Open pack surface"
        secondaryHref="/v8/commercialization"
        secondaryLabel="Open commercialization surface"
        metrics={[
          { label: 'Experiments', value: String(protocolLab.total), hint: `${protocolLab.passed} verified` },
          { label: 'Routes', value: String(autoRouter.total), hint: `${autoRouter.active} active` },
          { label: 'Policies', value: String(sovereignData.total), hint: `${sovereignData.exportBlocked} export blocked` },
        ]}
        sideTitle="Twin layers"
        sideItems={[
          'Protocol lab captures runtime experiments.',
          'Auto router reflects live path state.',
          'Billing and settlement stay queryable alongside policy.',
        ]}
        sideStats={[
          { label: 'Cost', value: billingCosts.summary.totalCostDisplay, hint: `${billingCosts.summary.recordCount} cost records` },
          { label: 'Budget', value: String(billingBudgets.total), hint: 'guardrails visible' },
          { label: 'Settlement', value: String(settlements.summary.total), hint: 'partner usage evidence' },
        ]}
      />

      <V8SectionPanel kicker="Actions" title="Write into the twin" summary="The twin can now mutate the same runtime records it displays.">
        <DigitalTwinOpsPanel routes={routeSummaries} settlements={settlementSummaries} budgets={budgetSummaries} />
      </V8SectionPanel>

      <V8SectionPanel kicker="Simulation" title="Protocol lab" summary="Experimental protocol families and conformance bands are visible as runtime evidence.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {latestExperiments.map((experiment) => (
            <Card key={experiment.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{experiment.experimentName}</CardTitle>
                    <CardDescription className="text-slate-300">{experiment.runtimeHint}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {experiment.statusLabel}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-300">
                <div>Band: {experiment.conformanceBand}</div>
                <div>Score: {experiment.conformanceScore}</div>
                <div>{experiment.notes ?? 'No experiment notes'}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Routing" title="Auto router" summary="Manual overrides and active paths stay in the same operational view.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {latestRoutes.map((route) => (
            <Card key={route.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-base">{route.pathLabel}</CardTitle>
                    <CardDescription className="text-slate-300">{route.failoverStrategy} · {route.routingMode}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {route.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-300">
                <div>Auto enabled: {route.isAutoEnabled ? 'yes' : 'no'}</div>
                <div>Manual override: {route.isManualOverride ? 'yes' : 'no'}</div>
                <div>Decision: {route.lastDecision ?? 'n/a'}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-2">
        <V8SectionPanel kicker="Guardrails" title="Sovereign data" summary="Residency, deletion and export policy remain visible in the twin.">
          <div className="grid gap-4 md:grid-cols-2">
            {latestPolicies.map((policy) => (
              <div key={policy.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{policy.residencyLabel}</div>
                    <div className="mt-1 text-base font-semibold text-white">{policy.dataDomain}</div>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {policy.exportAllowedFlag ? 'export allowed' : 'export blocked'}
                  </Badge>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Retention {policy.retentionWindowLabel} · deletion {policy.deletionMode}
                </p>
              </div>
            ))}
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Finance" title="Cost and settlement" summary="The twin keeps cost, budget and settlement evidence queryable together.">
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <MiniStat label="Cost records" value={`${billingCosts.summary.recordCount}`} detail={billingCosts.summary.totalCostDisplay} />
              <MiniStat label="Budgets" value={`${billingBudgets.total}`} detail="live guardrails" />
              <MiniStat label="Settlements" value={`${settlements.summary.total}`} detail="usage evidence" />
              <MiniStat label="Tokens" value={`${billingCosts.summary.totalTokens.toLocaleString('en-US')}`} detail="input + output" />
            </div>

            <div className="grid gap-3">
              {latestCosts.map((cost) => (
                <div key={cost.id} className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                  <div className="flex items-center justify-between gap-3">
                    <div className="font-medium text-white">{cost.provider} / {cost.model}</div>
                    <div>{cost.currency} {(cost.costMicros / 1_000_000).toFixed(6)}</div>
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {cost.tokensInput.toLocaleString('en-US')} in · {cost.tokensOutput.toLocaleString('en-US')} out
                  </div>
                </div>
              ))}
            </div>
          </div>
        </V8SectionPanel>
      </div>

      <V8SectionPanel kicker="Settlement" title="Usage evidence" summary="A digital twin only matters if the partner path and usage records are queryable together.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {latestSettlements.map((settlement) => (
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
                <div>Usage: {settlement.usageUnits}</div>
                <div>Amount: {(settlement.amountMicros / 1_000_000).toFixed(6)} {settlement.currency}</div>
                <div>Updated: {new Date(settlement.updatedAt).toLocaleString()}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function MiniStat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-base font-semibold text-white">{value}</div>
      <div className="mt-0.5 text-xs text-slate-300">{detail}</div>
    </div>
  )
}
