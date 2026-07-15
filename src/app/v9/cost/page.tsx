import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveCostBoundaryGateState } from '@/server/v9/cost'
import { getCostBoundarySnapshot } from '@/server/v9/cost'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'
import { resolveCostBoundaryScopeFromParts } from '../../api/v9/cost/_shared'

export const dynamic = 'force-dynamic'

type CostBoundarySearchParams = {
  orgId?: string
  role?: string
  q?: string
  projectId?: string
  executionId?: string
  usageEventId?: string
  budgetId?: string
  attributionId?: string
  lineageId?: string
  v8Commercialization?: string
  v9CostBoundary?: string
}

export default async function V9CostPage({
  searchParams,
}: {
  searchParams?: Promise<CostBoundarySearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const v8FeatureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const fallbackOrganizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const fallbackRole = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolveCostBoundaryGateState(v8FeatureFlags, v9FeatureFlags, {
    v8Commercialization: params.v8Commercialization ?? null,
    v9CostBoundary: params.v9CostBoundary ?? null,
  })

  if (!gate.v8CommercializationEnabled || !gate.v9CostBoundaryEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP4"
          title="Usage Metering, Budget Control, and Cost Attribution"
          titleAccent="first slice"
          summary="This read-first projection composes execution usage, budget decisions, cost attribution, and dispute-ready lineage on top of V8 commercialization, V8 cost, audit, and WP3 execution records. It stays default-off until both the commercialization gate and the V9 cost boundary gate are explicitly enabled."
          primaryHref="/docs/v9/v9-wp4-scope-intake-record"
          primaryLabel="Open scope intake"
          secondaryHref="/v9/usage"
          secondaryLabel="Open compatibility alias"
          metrics={[
            { label: 'Route', value: '/v9/cost', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'dual default-off gate' },
            { label: 'Sources', value: '4', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Cost boundary scope"
          sideItems={[
            `Org: ${fallbackOrganizationId}`,
            `Role: ${fallbackRole}`,
            'Usage, budget, attribution, and lineage projections stay hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.commercialization.enabled + v9.costBoundary.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Settlement', value: 'off', hint: 'no commerce closeout' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Cost boundary route is locked"
          summary="The surface remains unavailable by default. Enabling commercialization and the V9 cost boundary flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Cost boundary projection disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until both the existing commercialization feature flag and the V9 cost boundary feature flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.commercialization.enabled', v8FeatureFlags.commercializationEnabled],
                  ['v9.costBoundary.enabled', v9FeatureFlags.costBoundaryEnabled],
                ].map(([label, enabled]) => (
                  <div key={label as string} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                    <div className="mt-1 text-sm font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
      </V8SectionPanel>
    </V8Shell>
    )
  }

  const scopeResolution = resolveCostBoundaryScopeFromParts({
    headerOrganizationId: headerList.get('x-org-id'),
    queryOrganizationId: params.orgId ?? null,
    headerRole: headerList.get('x-org-role'),
    queryRole: params.role ?? null,
  })

  if (scopeResolution.error || !scopeResolution.scope) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP4"
          title="Cost boundary scope is rejected"
          titleAccent="org mismatch"
          summary="The request mixes conflicting organization or role values. The cost boundary surface only renders when the scope is consistent."
          primaryHref="/docs/v9/v9-wp4-scope-intake-record"
          primaryLabel="Open scope intake"
          secondaryHref="/v9/usage"
          secondaryLabel="Open compatibility alias"
          metrics={[
            { label: 'Route', value: '/v9/cost', hint: 'projection surface' },
            { label: 'Mode', value: 'rejected', hint: 'conflicting scope inputs' },
            { label: 'Sources', value: '0', hint: 'no snapshot loaded' },
          ]}
          sideTitle="Scope check"
          sideItems={[
            `Org header: ${headerList.get('x-org-id') ?? 'missing'}`,
            `Org query: ${params.orgId ?? 'missing'}`,
            `Role header: ${headerList.get('x-org-role') ?? 'missing'}`,
            `Role query: ${params.role ?? 'missing'}`,
          ]}
          sideStats={[
            { label: 'Gate', value: 'org + role consistency', hint: 'controlled rejection' },
            { label: 'Runtime', value: 'none', hint: 'read-only projection only' },
            { label: 'Settlement', value: 'off', hint: 'no commerce closeout' },
          ]}
        />

        <V8SectionPanel kicker="Access" title="Cost boundary request rejected" summary="Fix the conflicting organization or role values before retrying the route.">
          <div className="rounded-[1.25rem] border border-rose-400/20 bg-rose-500/10 p-5 text-rose-50">
            <div className="text-xs uppercase tracking-[0.22em] text-rose-100/80">Rejection</div>
            <div className="mt-2 text-lg font-semibold">Conflicting scope values</div>
            <p className="mt-3 text-sm leading-6 text-rose-50/85">
              The request supplies both header and query values for organization or role, and they do not match.
            </p>
          </div>
        </V8SectionPanel>
      </V8Shell>
    )
  }

  const scope = scopeResolution.scope
  const organizationId = scope.organizationId
  const role = scope.role

  let snapshot: Awaited<ReturnType<typeof getCostBoundarySnapshot>>
  try {
    snapshot = await getCostBoundarySnapshot(
      { organizationId, role },
      {
        query,
        projectId: params.projectId?.trim(),
        executionId: params.executionId?.trim(),
        usageEventId: params.usageEventId?.trim(),
        budgetId: params.budgetId?.trim(),
        attributionId: params.attributionId?.trim(),
        lineageId: params.lineageId?.trim(),
      },
    )
  } catch {
    return renderCostBoundaryFailurePage({ organizationId, role })
  }

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP4"
        title="Usage Metering, Budget Control, and Cost Attribution"
        titleAccent="first slice"
        summary="A read-first org-scoped projection of execution usage, budget decisions, cost attribution, and dispute-ready lineage. It reuses V8 commercialization, V8 cost, audit, evidence, and WP3 execution sources without creating a new runtime or settlement path."
        primaryHref="/docs/v9/v9-wp4-scope-intake-record"
        primaryLabel="Open scope intake"
        secondaryHref="/v9/usage"
        secondaryLabel="Open compatibility alias"
        metrics={[
          { label: 'Usage events', value: String(snapshot.summary.usageEventCount), hint: 'visible projections' },
          { label: 'Budgets', value: String(snapshot.summary.budgetDecisionCount), hint: 'budget decisions' },
          { label: 'Cost attributions', value: String(snapshot.summary.attributionCount), hint: formatMicros(snapshot.summary.totalCostMicros) },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Project: ${snapshot.selectedProject?.project.name ?? 'none'}`,
          `Role: ${role}`,
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/cost', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first slice' },
          { label: 'Runtime', value: 'none', hint: 'no settlement / payment' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the cost boundary projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationId} />
            <input type="hidden" name="role" value={role} />
            {params.v8Commercialization ? <input type="hidden" name="v8Commercialization" value={params.v8Commercialization} /> : null}
            {params.v9CostBoundary ? <input type="hidden" name="v9CostBoundary" value={params.v9CostBoundary} /> : null}
            {params.executionId ? <input type="hidden" name="executionId" value={params.executionId} /> : null}
            {params.usageEventId ? <input type="hidden" name="usageEventId" value={params.usageEventId} /> : null}
            {params.budgetId ? <input type="hidden" name="budgetId" value={params.budgetId} /> : null}
            {params.attributionId ? <input type="hidden" name="attributionId" value={params.attributionId} /> : null}
            {params.lineageId ? <input type="hidden" name="lineageId" value={params.lineageId} /> : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search usage events, budgets, attribution, or lineage"
              aria-label="Search cost boundary"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
            <select
              name="projectId"
              defaultValue={snapshot.selectedProject?.project.id ?? ''}
              aria-label="Project selector"
              className="h-11 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm text-white"
            >
              <option value="">Select project</option>
              {snapshot.projects.map((project) => (
                <option key={project.project.id} value={project.project.id}>
                  {project.project.name}
                </option>
              ))}
            </select>
            <Input
              readOnly
              value={snapshot.selectedProject?.conversationTitle ?? snapshot.selectedProject?.project.id ?? ''}
              aria-label="Selected conversation"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
          </div>
          <div className="flex gap-3">
            <Button type="submit" className="h-11 rounded-2xl px-5">
              Search
            </Button>
            <Link
              href={`/v9/cost?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Projection"
        title="Usage, budget, attribution, and lineage tabs"
        summary="The tabs keep usage events, budget decisions, cost attribution, and dispute-ready lineage separate while sharing the same org-scoped source boundary."
      >
        <Tabs defaultValue="usage" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="usage" className="rounded-full px-4 py-2 text-sm">
              Usage events
            </TabsTrigger>
            <TabsTrigger value="budget" className="rounded-full px-4 py-2 text-sm">
              Budget decisions
            </TabsTrigger>
            <TabsTrigger value="cost" className="rounded-full px-4 py-2 text-sm">
              Cost attribution
            </TabsTrigger>
            <TabsTrigger value="lineage" className="rounded-full px-4 py-2 text-sm">
              Lineage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="usage" className="mt-0">
            <div className="grid gap-4">
              {snapshot.usageEvents.length > 0 ? (
                snapshot.usageEvents.map((usageEvent) => (
                  <UsageEventCard
                    key={usageEvent.id}
                    usageEvent={usageEvent}
                    selected={snapshot.selectedUsageEvent?.id === usageEvent.id}
                  />
                ))
              ) : (
                <EmptyState title="No usage events matched" message="No projected usage records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="budget" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.budgetDecisions.length > 0 ? (
                snapshot.budgetDecisions.map((budgetDecision) => (
                  <BudgetDecisionCard
                    key={budgetDecision.id}
                    budgetDecision={budgetDecision}
                    selected={snapshot.selectedBudgetDecision?.id === budgetDecision.id}
                  />
                ))
              ) : (
                <EmptyState title="No budget decisions matched" message="No projected budget decisions matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="cost" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.costAttributions.length > 0 ? (
                snapshot.costAttributions.map((attribution) => (
                  <CostAttributionCard
                    key={attribution.id}
                    attribution={attribution}
                    selected={snapshot.selectedCostAttribution?.id === attribution.id}
                  />
                ))
              ) : (
                <EmptyState title="No cost attributions matched" message="No projected cost attribution records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="lineage" className="mt-0">
            <div className="grid gap-4">
              {snapshot.lineage.length > 0 ? (
                snapshot.lineage.map((lineage) => (
                  <LineageCard key={lineage.id} lineage={lineage} selected={snapshot.selectedLineage?.id === lineage.id} />
                ))
              ) : (
                <EmptyState title="No lineage matched" message="No projected lineage records matched the current filter set." />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Evidence"
        title="Selected projection details"
        summary="The selected records are shown in a compact read-only block to make the cost boundary reviewable without exposing write actions."
      >
        <div className="grid gap-4 xl:grid-cols-3">
          <DetailCard
            title="Usage event"
            badge={snapshot.selectedUsageEvent ? 'selected' : 'none'}
            rows={
              snapshot.selectedUsageEvent
                ? [
                    ['Execution', snapshot.selectedUsageEvent.executionId],
                    ['Binding key', snapshot.selectedUsageEvent.bindingKey],
                    ['Binding', snapshot.selectedUsageEvent.bindingStatus],
                    ['Binding evidence', snapshot.selectedUsageEvent.bindingEvidenceRef],
                    ['Caller org', snapshot.selectedUsageEvent.callerOrganizationId],
                    ['Provider org', snapshot.selectedUsageEvent.providerOrganizationId],
                    ['Partner', snapshot.selectedUsageEvent.providerPartnerLabel],
                    ['Partner id', snapshot.selectedUsageEvent.partnerId ?? 'unresolved'],
                    ['Capability', snapshot.selectedUsageEvent.capabilityId ?? 'unavailable'],
                    ['Capability version', snapshot.selectedUsageEvent.capabilityVersion ?? 'unavailable'],
                    ['Evidence', snapshot.selectedUsageEvent.evidenceRef],
                    ['Budget check', snapshot.selectedUsageEvent.budgetCheckStatus],
                    ['Budget reason', snapshot.selectedUsageEvent.budgetCheckReason],
                    ['Budget limit', snapshot.selectedUsageEvent.budgetLimitMicros !== null ? formatMicros(snapshot.selectedUsageEvent.budgetLimitMicros) : 'none'],
                    ['Budget used', snapshot.selectedUsageEvent.budgetUsedMicros !== null ? formatMicros(snapshot.selectedUsageEvent.budgetUsedMicros) : 'none'],
                    ['Budget remaining', snapshot.selectedUsageEvent.budgetRemainingMicros !== null ? formatMicros(snapshot.selectedUsageEvent.budgetRemainingMicros) : 'none'],
                    ['Measurement', snapshot.selectedUsageEvent.measurementStatus],
                    ['Measurement issues', snapshot.selectedUsageEvent.measurementIssues.join('; ') || 'none'],
                    ['Quantity', `${snapshot.selectedUsageEvent.quantity} ${snapshot.selectedUsageEvent.unit}`],
                    ['Binding issues', snapshot.selectedUsageEvent.bindingIssues.join('; ') || 'none'],
                  ]
                : [['Status', 'No usage event selected']]
            }
          />
          <DetailCard
            title="Budget decision"
            badge={snapshot.selectedBudgetDecision ? 'selected' : 'none'}
            rows={
              snapshot.selectedBudgetDecision
                ? [
                    ['Budget id', snapshot.selectedBudgetDecision.budgetId],
                    ['Decision', snapshot.selectedBudgetDecision.decision],
                    ['Check status', snapshot.selectedBudgetDecision.budgetCheckStatus],
                    ['Reason', snapshot.selectedBudgetDecision.rejectionReason ?? 'none'],
                    ['Measurement', snapshot.selectedBudgetDecision.measurementStatus],
                    ['Measurement issues', snapshot.selectedBudgetDecision.measurementIssues.join('; ') || 'none'],
                    ['Limit', snapshot.selectedBudgetDecision.limitDisplay],
                    ['Used', snapshot.selectedBudgetDecision.usedDisplay],
                    ['Remaining', formatMicros(snapshot.selectedBudgetDecision.budgetRemainingMicros)],
                    ['Usage', `${snapshot.selectedBudgetDecision.usagePercent.toFixed(2)}%`],
                    ['Rule', snapshot.selectedBudgetDecision.ruleRef],
                  ]
                : [['Status', 'No budget decision selected']]
            }
          />
          <DetailCard
            title="Cost attribution and lineage"
            badge={snapshot.selectedLineage ? 'selected' : 'none'}
            rows={
              snapshot.selectedLineage && snapshot.selectedCostAttribution
                ? [
                    ['Attribution', snapshot.selectedCostAttribution.id],
                    ['Attribution status', snapshot.selectedCostAttribution.attributionStatus],
                    ['Rule', snapshot.selectedCostAttribution.attributionRule],
                    ['Calculation rule', snapshot.selectedCostAttribution.calculationRuleRef],
                    ['Calculation evidence', snapshot.selectedCostAttribution.calculationEvidenceRef],
                    ['Measurement', snapshot.selectedCostAttribution.measurementStatus],
                    ['Measurement issues', snapshot.selectedCostAttribution.measurementIssues.join('; ') || 'none'],
                    ['Chain refs', snapshot.selectedLineage.chainRefs.join(', ') || 'none'],
                    ['Audit refs', snapshot.selectedLineage.auditRefs.join(', ') || 'none'],
                    ['Artifacts', snapshot.selectedLineage.artifactRefs.join(', ') || 'none'],
                    ['Evidence refs', snapshot.selectedLineage.evidenceRefs.join(', ') || 'none'],
                    ['Dispute issues', snapshot.selectedLineage.disputeIssues.join('; ') || 'none'],
                    ['Dispute status', snapshot.selectedLineage.disputeStatus],
                  ]
                : [['Status', 'No attribution or lineage selected']]
            }
          />
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function UsageEventCard({
  usageEvent,
  selected,
}: {
  usageEvent: {
    id: string
    executionId: string
    bindingKey: string
    providerPartnerLabel: string
    providerOrganizationId: string
    capabilityId: string | null
    capabilityVersion: string | null
    callerOrganizationId: string
    partnerId: string | null
    bindingStatus: string
    bindingIssues: string[]
    bindingEvidenceRef: string
    budgetCheckStatus: string
    budgetCheckReason: string
    budgetLimitMicros: number | null
    budgetUsedMicros: number | null
    budgetRemainingMicros: number | null
    budgetDecisionId: string | null
    evidenceRef: string
    quantity: number
    unit: string
    summary: string
    createdAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{usageEvent.executionId}</CardTitle>
            <CardDescription className="text-slate-300">{usageEvent.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {selected ? 'selected' : 'usage'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Partner: {usageEvent.providerPartnerLabel}</div>
        <div>Provider org: {usageEvent.providerOrganizationId}</div>
        <div>Capability: {usageEvent.capabilityId ?? 'unavailable'} {usageEvent.capabilityVersion ? `@ ${usageEvent.capabilityVersion}` : ''}</div>
        <div>Budget ref: {usageEvent.budgetDecisionId ?? 'none'}</div>
        <div>Evidence ref: {usageEvent.evidenceRef}</div>
        <div>Usage: {usageEvent.quantity} {usageEvent.unit}</div>
        <div>Recorded: {formatDate(usageEvent.createdAt)}</div>
      </CardContent>
    </Card>
  )
}

function BudgetDecisionCard({
  budgetDecision,
  selected,
}: {
  budgetDecision: {
    id: string
    budgetId: string
    decision: string
    budgetCheckStatus: string
    rejectionReason: string | null
    budgetRemainingMicros: number
    limitDisplay: string
    usedDisplay: string
    usagePercent: number
    ruleRef: string
    summary: string
    createdAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{budgetDecision.budgetId}</CardTitle>
            <CardDescription className="text-slate-300">{budgetDecision.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {selected ? 'selected' : budgetDecision.decision}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Limit: {budgetDecision.limitDisplay}</div>
        <div>Used: {budgetDecision.usedDisplay}</div>
        <div>Usage: {budgetDecision.usagePercent.toFixed(2)}%</div>
        <div>Recorded: {formatDate(budgetDecision.createdAt)}</div>
      </CardContent>
    </Card>
  )
}

function CostAttributionCard({
  attribution,
  selected,
}: {
  attribution: {
    id: string
    costId: string
    executionId: string | null
    providerPartnerLabel: string
    providerOrganizationId: string
    partnerId: string | null
    capabilityId: string | null
    capabilityVersion: string | null
    attributionStatus: string
    validationIssues: string[]
    amountMicros: number
    currency: string
    attributionRule: string
    calculationRuleRef: string
    calculationEvidenceRef: string
    evidenceRef: string | null
    summary: string
    createdAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{attribution.costId}</CardTitle>
            <CardDescription className="text-slate-300">{attribution.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {selected ? 'selected' : 'attributed'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Execution: {attribution.executionId ?? 'unbound'}</div>
        <div>Partner id: {attribution.partnerId ?? 'unresolved'}</div>
        <div>Capability: {attribution.capabilityId ?? 'unavailable'} {attribution.capabilityVersion ? `@ ${attribution.capabilityVersion}` : ''}</div>
        <div>Amount: {formatMicros(attribution.amountMicros)} {attribution.currency}</div>
        <div>Rule: {attribution.attributionRule}</div>
        <div>Validation: {attribution.attributionStatus}</div>
        <div>Validation issues: {attribution.validationIssues.join('; ') || 'none'}</div>
        <div>Calculation rule: {attribution.calculationRuleRef}</div>
        <div>Calculation evidence: {attribution.calculationEvidenceRef}</div>
        <div>Evidence ref: {attribution.evidenceRef ?? 'none'}</div>
      </CardContent>
    </Card>
  )
}

function LineageCard({
  lineage,
  selected,
}: {
  lineage: {
    id: string
    usageEventId: string | null
    executionId: string | null
    chainRefs: string[]
    artifactRefs: string[]
    evidenceRefs: string[]
    auditRefs: string[]
    disputeStatus: string
    summary: string
    createdAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{lineage.id}</CardTitle>
            <CardDescription className="text-slate-300">{lineage.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {selected ? 'selected' : lineage.disputeStatus}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Usage event: {lineage.usageEventId ?? 'none'}</div>
        <div>Execution: {lineage.executionId ?? 'none'}</div>
        <div>Chain refs: {lineage.chainRefs.join(', ') || 'none'}</div>
        <div>Artifacts: {lineage.artifactRefs.join(', ') || 'none'}</div>
        <div>Evidence refs: {lineage.evidenceRefs.join(', ') || 'none'}</div>
        <div>Recorded: {formatDate(lineage.createdAt)}</div>
      </CardContent>
    </Card>
  )
}

function DetailCard({
  title,
  badge,
  rows,
}: {
  title: string
  badge: string
  rows: Array<[string, string]>
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <CardTitle className="text-base">{title}</CardTitle>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {badge}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        {rows.map(([label, value]) => (
          <div key={label}>
            <span className="text-slate-400">{label}:</span> {value}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-[1.5rem] border border-dashed border-white/10 bg-black/10 px-4 py-5 text-sm text-slate-300">
      <div className="font-semibold text-slate-100">{title}</div>
      <div className="mt-2 leading-6">{message}</div>
    </div>
  )
}

function normalizeRole(role?: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (role === 'viewer' || role === 'member' || role === 'admin' || role === 'owner') return role
  return 'member'
}

function formatMicros(micros: number): string {
  return `$${(micros / 1_000_000).toFixed(6)}`
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

function renderCostBoundaryFailurePage({
  organizationId,
  role,
}: {
  organizationId: string
  role: string
}) {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP4"
        title="Cost boundary projection failed"
        titleAccent="load error"
        summary="The read-only cost boundary surface could not load a valid projection. The route remains read-only and no write path is introduced."
        primaryHref="/docs/v9/v9-wp4-first-poc-review"
        primaryLabel="Open first POC review"
        secondaryHref="/v9/usage"
        secondaryLabel="Open compatibility alias"
        metrics={[
          { label: 'Route', value: '/v9/cost', hint: 'projection surface' },
          { label: 'Mode', value: 'error', hint: 'load failure' },
          { label: 'Sources', value: '0', hint: 'snapshot unavailable' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Role: ${role}`,
          'Snapshot loading failed before the projection could be rendered.',
        ]}
        sideStats={[
          { label: 'Gate', value: 'read-only projection', hint: 'no settlement / payment' },
          { label: 'Runtime', value: 'none', hint: 'failure is contained' },
          { label: 'Settlement', value: 'off', hint: 'no commerce closeout' },
        ]}
      />

      <V8SectionPanel kicker="Error" title="Projection could not be loaded" summary="Retry after repairing the upstream record or route input.">
        <div className="rounded-[1.25rem] border border-rose-400/20 bg-rose-500/10 p-5 text-rose-50">
          <div className="text-xs uppercase tracking-[0.22em] text-rose-100/80">Failure</div>
          <div className="mt-2 text-lg font-semibold">Cost boundary projection failed</div>
          <p className="mt-3 text-sm leading-6 text-rose-50/85">
            The server rejected the projection request or encountered an unexpected loading error.
          </p>
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}
