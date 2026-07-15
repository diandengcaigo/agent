import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveCustomerValidationGateState } from '@/server/v9/customer-validation'
import { getCustomerValidationSnapshot } from '@/server/v9/customer-validation'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'
import { resolveValidationScopeFromParts } from '../../api/v9/validation/_shared'

export const dynamic = 'force-dynamic'

type CustomerValidationSearchParams = {
  orgId?: string
  role?: string
  q?: string
  projectId?: string
  partnerId?: string
  validationRecordId?: string
  feedbackId?: string
  signalId?: string
  v8Commercialization?: string
  v8Federation?: string
  v9CustomerValidation?: string
}

export default async function V9ValidationPage({
  searchParams,
}: {
  searchParams?: Promise<CustomerValidationSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const v8FeatureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolveCustomerValidationGateState(v8FeatureFlags, v9FeatureFlags, {
    v8Commercialization: params.v8Commercialization ?? null,
    v8Federation: params.v8Federation ?? null,
    v9CustomerValidation: params.v9CustomerValidation ?? null,
  })

  if (!gate.v8CommercializationEnabled || !gate.v8FederationEnabled || !gate.v9CustomerValidationEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP6"
          title="Customer Validation and Network Operations"
          titleAccent="first slice"
          summary="This validation surface composes partner onboarding feedback, capability adoption signals, execution evidence review, cost / usage feedback, renewal signal collection, and network operations summaries on top of the frozen WP1-WP5 evidence chain. It stays default-off until commercialization, federation, and the WP6 customer-validation gate are explicitly enabled."
          primaryHref="/docs/v9/v9-wp6-scope-intake-record"
          primaryLabel="Open scope intake"
          secondaryHref="/v9/settlement"
          secondaryLabel="Open settlement source"
          metrics={[
            { label: 'Route', value: '/v9/validation', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'triple default-off gate' },
            { label: 'Sources', value: '3', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Validation scope"
          sideItems={[
            `Org: ${organizationId}`,
            `Role: ${role}`,
            'Validation evidence and network operations summaries stay hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.commercialization.enabled + v8.federation.enabled + v9.customerValidation.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Marketplace', value: 'off', hint: 'no trading or settlement path' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Validation route is locked"
          summary="The surface remains unavailable by default. Enabling commercialization, federation, and the V9 customer-validation flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Customer validation projection disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until the existing commercialization feature flag, the existing federation feature flag, and the V9 customer validation feature flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.commercialization.enabled', v8FeatureFlags.commercializationEnabled],
                  ['v8.federation.enabled', v8FeatureFlags.federationEnabled],
                  ['v9.customerValidation.enabled', v9FeatureFlags.customerValidationEnabled],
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

  const scopeResolution = resolveValidationScopeFromParts({
    headerOrganizationId: headerList.get('x-org-id'),
    queryOrganizationId: params.orgId ?? null,
    headerRole: headerList.get('x-org-role'),
    queryRole: params.role ?? null,
  })

  if (scopeResolution.error || !scopeResolution.scope) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP6"
          title="Validation scope is rejected"
          titleAccent="org mismatch"
          summary="The request mixes conflicting organization or role values. The validation surface only renders when the scope is consistent."
          primaryHref="/docs/v9/v9-wp6-scope-intake-record"
          primaryLabel="Open scope intake"
          secondaryHref="/v9/settlement"
          secondaryLabel="Open settlement source"
          metrics={[
            { label: 'Route', value: '/v9/validation', hint: 'projection surface' },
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
            { label: 'Marketplace', value: 'off', hint: 'no trading or settlement path' },
          ]}
        />

        <V8SectionPanel kicker="Access" title="Validation request rejected" summary="Fix the conflicting organization or role values before retrying the route.">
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
  const organizationIdResolved = scope.organizationId
  const roleResolved = scope.role

  let snapshot: Awaited<ReturnType<typeof getCustomerValidationSnapshot>>
  try {
    snapshot = await getCustomerValidationSnapshot(
      { organizationId: organizationIdResolved, role: roleResolved },
      {
        query,
        projectId: params.projectId?.trim(),
        partnerId: params.partnerId?.trim(),
        validationRecordId: params.validationRecordId?.trim(),
        feedbackId: params.feedbackId?.trim(),
        signalId: params.signalId?.trim(),
      },
    )
  } catch {
    return renderValidationFailurePage({ organizationId: organizationIdResolved, role: roleResolved })
  }
  const detailBaseHref = snapshot.selectedValidationRecord
    ? `/v9/validation/${encodeURIComponent(snapshot.selectedValidationRecord.id)}?orgId=${encodeURIComponent(organizationIdResolved)}&role=${encodeURIComponent(roleResolved)}&projectId=${encodeURIComponent(snapshot.selectedProject?.project.id ?? '')}`
    : `/v9/validation?orgId=${encodeURIComponent(organizationIdResolved)}&role=${encodeURIComponent(roleResolved)}`
  const validationHistory = [...snapshot.validationRecords].sort((left, right) => right.updatedAt - left.updatedAt).slice(0, 5)
  const validationTrend = {
    ready: snapshot.validationRecords.filter((record) => record.validationState === 'ready').length,
    review_required: snapshot.validationRecords.filter((record) => record.validationState === 'review_required').length,
    blocked: snapshot.validationRecords.filter((record) => record.validationState === 'blocked').length,
  }

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP6"
        title="Customer Validation and Network Operations"
        titleAccent="first slice"
        summary="A read-first org-scoped projection of validation records, partner feedback, capability adoption signals, execution evidence review, cost / usage feedback, renewal signals, and network operations summaries. It reuses V8 federation, V8 commercialization, WP3 execution evidence, WP4 cost attribution, and WP5 settlement / reputation / renewal sources without creating a new runtime or marketplace path."
        primaryHref="/docs/v9/v9-wp6-scope-intake-record"
        primaryLabel="Open scope intake"
        secondaryHref={detailBaseHref}
        secondaryLabel="Open detail path"
        metrics={[
          { label: 'Validation records', value: String(snapshot.summary.validationRecordCount), hint: 'projected records' },
          { label: 'Ready', value: String(snapshot.summary.readyValidationCount), hint: 'validation-ready' },
          { label: 'Blocked', value: String(snapshot.summary.blockedValidationCount), hint: 'hard blockers' },
          { label: 'Execution evidence', value: String(snapshot.summary.totalExecutionEvidenceCount), hint: 'WP3 reuse' },
          { label: 'Cost / settlement', value: formatMicros(snapshot.summary.totalCostMicros + snapshot.summary.totalSettlementAmountMicros), hint: 'WP4 + WP5 reuse' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationIdResolved}`,
          `Project: ${snapshot.selectedProject?.project.name ?? 'none'}`,
          `Role: ${roleResolved}`,
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/validation', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first slice' },
          { label: 'Marketplace', value: 'off', hint: 'no trading / settlement execution' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the validation projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationIdResolved} />
            <input type="hidden" name="role" value={roleResolved} />
            {params.v8Commercialization ? <input type="hidden" name="v8Commercialization" value={params.v8Commercialization} /> : null}
            {params.v8Federation ? <input type="hidden" name="v8Federation" value={params.v8Federation} /> : null}
            {params.v9CustomerValidation ? <input type="hidden" name="v9CustomerValidation" value={params.v9CustomerValidation} /> : null}
            {params.projectId ? <input type="hidden" name="projectId" value={params.projectId} /> : null}
            {params.partnerId ? <input type="hidden" name="partnerId" value={params.partnerId} /> : null}
            {params.validationRecordId ? <input type="hidden" name="validationRecordId" value={params.validationRecordId} /> : null}
            {params.feedbackId ? <input type="hidden" name="feedbackId" value={params.feedbackId} /> : null}
            {params.signalId ? <input type="hidden" name="signalId" value={params.signalId} /> : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search validation records, feedback, adoption, evidence, or network operations"
              aria-label="Search validation"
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
              href={`/v9/validation?orgId=${encodeURIComponent(organizationIdResolved)}&role=${encodeURIComponent(roleResolved)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Projection"
        title="Validation, feedback, adoption, evidence, and operations tabs"
        summary="The tabs keep validation records, partner feedback, adoption signals, evidence review, and network operations separate while sharing the same org-scoped source boundary."
      >
        <Tabs defaultValue="validation" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="validation" className="rounded-full px-4 py-2 text-sm">Validation records</TabsTrigger>
            <TabsTrigger value="feedback" className="rounded-full px-4 py-2 text-sm">Partner feedback</TabsTrigger>
            <TabsTrigger value="adoption" className="rounded-full px-4 py-2 text-sm">Capability adoption</TabsTrigger>
            <TabsTrigger value="evidence" className="rounded-full px-4 py-2 text-sm">Evidence review</TabsTrigger>
            <TabsTrigger value="operations" className="rounded-full px-4 py-2 text-sm">Network operations</TabsTrigger>
          </TabsList>

          <TabsContent value="validation" className="mt-0">
            <div className="grid gap-4">
              {snapshot.validationRecords.length > 0 ? (
                snapshot.validationRecords.map((record) => (
                  <ValidationRecordCard
                    key={record.id}
                    record={record}
                    detailHref={`/v9/validation/${encodeURIComponent(record.id)}?orgId=${encodeURIComponent(organizationIdResolved)}&role=${encodeURIComponent(roleResolved)}&projectId=${encodeURIComponent(snapshot.selectedProject?.project.id ?? '')}`}
                    selected={snapshot.selectedValidationRecord?.id === record.id}
                  />
                ))
              ) : (
                <EmptyState title="No validation records matched" message="No projected validation records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="feedback" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.partnerFeedback.length > 0 ? (
                snapshot.partnerFeedback.map((feedback) => (
                  <PartnerFeedbackCard
                    key={feedback.id}
                    feedback={feedback}
                    selected={snapshot.selectedPartnerFeedback?.id === feedback.id}
                  />
                ))
              ) : (
                <EmptyState title="No partner feedback matched" message="No projected partner feedback matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="adoption" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.adoptionSignals.length > 0 ? (
                snapshot.adoptionSignals.map((signal) => (
                  <AdoptionSignalCard
                    key={signal.id}
                    signal={signal}
                    selected={snapshot.selectedAdoptionSignal?.id === signal.id}
                  />
                ))
              ) : (
                <EmptyState title="No adoption signals matched" message="No projected capability adoption signals matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="evidence" className="mt-0">
            <div className="grid gap-4">
              {snapshot.evidenceReviews.length > 0 ? (
                snapshot.evidenceReviews.map((review) => (
                  <EvidenceReviewCard
                    key={review.id}
                    review={review}
                    selected={snapshot.selectedEvidenceReview?.id === review.id}
                  />
                ))
              ) : (
                <EmptyState title="No evidence reviews matched" message="No projected evidence reviews matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="operations" className="mt-0">
            <div className="grid gap-4">
              {snapshot.operations.length > 0 ? (
                snapshot.operations.map((operation) => (
                  <OperationsCard
                    key={operation.id}
                    operation={operation}
                    selected={snapshot.selectedOperation?.id === operation.id}
                  />
                ))
              ) : (
                <EmptyState title="No operations summaries matched" message="No projected network operations summaries matched the current filter set." />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Evidence"
        title="Selected projection details"
        summary="The selected records are shown in a compact read-only block to make the validation lane reviewable without exposing write actions."
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <DetailCard
            title="Validation record"
            badge={snapshot.selectedValidationRecord ? 'selected' : 'none'}
            rows={snapshot.selectedValidationRecord ? [
              ['Project', snapshot.selectedValidationRecord.projectName],
              ['Partner', snapshot.selectedValidationRecord.partnerName],
              ['Validation state', snapshot.selectedValidationRecord.validationState],
              ['Exception state', snapshot.selectedValidationRecord.exceptionState],
              ['Adoption signal', snapshot.selectedValidationRecord.capabilityAdoptionSignal],
              ['Evidence review', snapshot.selectedValidationRecord.evidenceReviewStatus],
              ['Cost / usage', snapshot.selectedValidationRecord.costUsageStatus],
              ['Renewal signal', snapshot.selectedValidationRecord.renewalSignal],
              ['Network ops', snapshot.selectedValidationRecord.networkOperationsStatus],
              ['Evidence ref', snapshot.selectedValidationRecord.evidenceRef],
              ['Lineage ref', snapshot.selectedValidationRecord.lineageRef],
              ['Trace chain', snapshot.selectedValidationRecord.traceChain.join(' | ')],
              ['Reasons', snapshot.selectedValidationRecord.reasons.length > 0 ? snapshot.selectedValidationRecord.reasons.join('; ') : 'none'],
              ['Updated', formatDate(snapshot.selectedValidationRecord.updatedAt)],
            ] : [['Status', 'No validation record selected']]}
          />
          <DetailCard
            title="Network operations"
            badge={snapshot.selectedOperation ? 'selected' : 'none'}
            rows={snapshot.selectedOperation ? [
              ['Project', snapshot.selectedOperation.projectName],
              ['Dashboard status', snapshot.selectedOperation.dashboardStatus],
              ['Ready', `${snapshot.selectedOperation.readyCount}`],
              ['Review required', `${snapshot.selectedOperation.reviewRequiredCount}`],
              ['Blocked', `${snapshot.selectedOperation.blockedCount}`],
              ['Execution evidence', `${snapshot.selectedOperation.executionEvidenceCount}`],
              ['Cost evidence', `${snapshot.selectedOperation.costEvidenceCount}`],
              ['Settlement count', `${snapshot.selectedOperation.settlementCount}`],
              ['Partner count', `${snapshot.selectedOperation.partnerCount}`],
              ['Updated', formatDate(snapshot.selectedOperation.updatedAt)],
            ] : [['Status', 'No operations summary selected']]}
          />
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Summary"
        title="Validation state distribution"
        summary="The first slice keeps the customer validation lane explainable by surfacing the exact distribution of ready, review_required, and blocked records."
      >
        <div className="grid gap-4 md:grid-cols-3">
          <MetricTile label="Ready" value={String(snapshot.summary.readyValidationCount)} hint="pass-ready records" />
          <MetricTile label="Review required" value={String(snapshot.summary.reviewRequiredValidationCount)} hint="needs operator review" />
          <MetricTile label="Blocked" value={String(snapshot.summary.blockedValidationCount)} hint="hard blockers" />
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Trend"
        title="Validation history and trend"
        summary="The beta follow-up keeps the recent validation trajectory visible so operators can spot downgrades, expiry, and evidence conflicts without leaving the read-only lane."
      >
        <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <DetailCard
            title="Trend summary"
            badge="recent"
            rows={[
              ['Recent ready', String(validationTrend.ready)],
              ['Recent review required', String(validationTrend.review_required)],
              ['Recent blocked', String(validationTrend.blocked)],
              ['Latest record', snapshot.validationRecords[0]?.partnerName ?? 'none'],
              ['Latest exception', snapshot.validationRecords[0]?.exceptionState ?? 'none'],
            ]}
          />
          <div className="grid gap-3">
            {validationHistory.length > 0 ? (
              validationHistory.map((record) => (
                <div key={record.id} className="rounded-[1.25rem] border border-white/10 bg-black/10 p-4 text-sm text-slate-300">
                  <div className="flex items-center justify-between gap-4">
                    <div className="font-medium text-slate-100">{record.partnerName}</div>
                    <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{formatDate(record.updatedAt)}</div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge variant="outline" className="border-white/15 text-slate-200">{record.validationState}</Badge>
                    <Badge variant="outline" className="border-white/15 text-slate-200">{record.exceptionState}</Badge>
                    <Badge variant="outline" className="border-white/15 text-slate-200">{record.capabilityAdoptionSignal}</Badge>
                  </div>
                  <div className="mt-2 leading-6 text-slate-400">{record.summary}</div>
                </div>
              ))
            ) : (
              <EmptyState title="No validation history" message="No projected validation history is available for the current filter set." />
            )}
          </div>
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Lifecycle"
        title="Validation lifecycle and exception state"
        summary="The POC keeps the customer validation lifecycle explicit so the selected record can be reopened as a stable detail path."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <DetailCard
            title="Lifecycle detail"
            badge={snapshot.selectedValidationRecord?.exceptionState ?? 'none'}
            rows={snapshot.selectedValidationRecord ? [
              ['Detail path', detailBaseHref],
              ['Lifecycle', snapshot.selectedValidationRecord.validationState],
              ['Exception', snapshot.selectedValidationRecord.exceptionState],
              ['Partner feedback', snapshot.selectedValidationRecord.partnerFeedbackStatus],
              ['Evidence review', snapshot.selectedValidationRecord.evidenceReviewStatus],
              ['Network ops', snapshot.selectedValidationRecord.networkOperationsStatus],
            ] : [['Status', 'No validation record selected']]}
          />
          <DetailCard
            title="Cross-org visibility"
            badge="org-scoped"
            rows={[
              ['Organization', organizationIdResolved],
              ['Role', roleResolved],
              ['Detail gate', 'header and query values must match'],
              ['Marketplace', 'off'],
            ]}
          />
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function ValidationRecordCard({
  record,
  detailHref,
  selected,
}: {
  record: {
    id: string
    projectName: string
    partnerName: string
    validationState: string
    exceptionState: string
    partnerFeedbackStatus: string
    capabilityAdoptionSignal: string
    evidenceReviewStatus: string
    costUsageStatus: string
    renewalSignal: string
    networkOperationsStatus: string
    reasons: string[]
    summary: string
    updatedAt: number
  }
  detailHref: string
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{record.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{record.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : record.validationState}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Exception: {record.exceptionState}</div>
        <div>Project: {record.projectName}</div>
        <div>Partner feedback: {record.partnerFeedbackStatus}</div>
        <div>Adoption: {record.capabilityAdoptionSignal}</div>
        <div>Evidence review: {record.evidenceReviewStatus}</div>
        <div>Cost / usage: {record.costUsageStatus}</div>
        <div>Renewal: {record.renewalSignal}</div>
        <div>Network ops: {record.networkOperationsStatus}</div>
        <div className="pt-2">
          <Link
            href={detailHref}
            className="inline-flex rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs font-medium text-white transition hover:bg-white/15"
          >
            Open detail path
          </Link>
        </div>
        <div>Reasons: {record.reasons.length > 0 ? record.reasons.join('; ') : 'none'}</div>
        <div>Updated: {formatDate(record.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function PartnerFeedbackCard({
  feedback,
  selected,
}: {
  feedback: {
    id: string
    partnerName: string
    feedbackStatus: string
    trustLevel: string
    evidenceCount: number
    summary: string
    updatedAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{feedback.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{feedback.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : feedback.feedbackStatus}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Trust level: {feedback.trustLevel}</div>
        <div>Evidence count: {feedback.evidenceCount}</div>
        <div>Updated: {formatDate(feedback.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function AdoptionSignalCard({
  signal,
  selected,
}: {
  signal: {
    id: string
    partnerName: string
    adoptionSignal: string
    executionEvidenceCount: number
    costEvidenceCount: number
    settlementDraftCount: number
    reason: string
    summary: string
    updatedAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{signal.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{signal.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : signal.adoptionSignal}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Execution evidence: {signal.executionEvidenceCount}</div>
        <div>Cost evidence: {signal.costEvidenceCount}</div>
        <div>Settlement drafts: {signal.settlementDraftCount}</div>
        <div>Reason: {signal.reason}</div>
        <div>Updated: {formatDate(signal.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function EvidenceReviewCard({
  review,
  selected,
}: {
  review: {
    id: string
    partnerName: string
    reviewStatus: string
    exceptionState: string
    evidenceRef: string
    lineageRef: string
    executionEvidenceRef: string
    costLineageRef: string
    settlementLineageRef: string
    traceChain: string[]
    summary: string
    updatedAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{review.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{review.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : review.reviewStatus}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Exception: {review.exceptionState}</div>
        <div>Evidence ref: {review.evidenceRef}</div>
        <div>Lineage ref: {review.lineageRef}</div>
        <div>Execution evidence: {review.executionEvidenceRef}</div>
        <div>Cost lineage: {review.costLineageRef}</div>
        <div>Settlement lineage: {review.settlementLineageRef}</div>
        <div>Trace chain: {review.traceChain.join(' | ')}</div>
        <div>Updated: {formatDate(review.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function OperationsCard({
  operation,
  selected,
}: {
  operation: {
    id: string
    projectName: string
    dashboardStatus: string
    readyCount: number
    reviewRequiredCount: number
    blockedCount: number
    executionEvidenceCount: number
    costEvidenceCount: number
    settlementCount: number
    partnerCount: number
    summary: string
    updatedAt: number
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{operation.projectName}</CardTitle>
            <CardDescription className="text-slate-300">{operation.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : operation.dashboardStatus}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Ready: {operation.readyCount}</div>
        <div>Review required: {operation.reviewRequiredCount}</div>
        <div>Blocked: {operation.blockedCount}</div>
        <div>Execution evidence: {operation.executionEvidenceCount}</div>
        <div>Cost evidence: {operation.costEvidenceCount}</div>
        <div>Settlement count: {operation.settlementCount}</div>
        <div>Partner count: {operation.partnerCount}</div>
        <div>Updated: {formatDate(operation.updatedAt)}</div>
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
          <Badge variant="outline" className="border-white/15 text-slate-200">{badge}</Badge>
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

function MetricTile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardContent className="space-y-2 p-5">
        <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">{label}</div>
        <div className="text-2xl font-semibold text-white">{value}</div>
        <div className="text-sm text-slate-300">{hint}</div>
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

function renderValidationFailurePage({
  organizationId,
  role,
}: {
  organizationId: string
  role: string
}) {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP6"
        title="Validation projection failed"
        titleAccent="load error"
        summary="The read-only validation surface could not load a valid projection. The route remains read-only and no write path is introduced."
        primaryHref="/docs/v9/v9-wp6-first-slice-review"
        primaryLabel="Open first slice review"
        secondaryHref="/v9/settlement"
        secondaryLabel="Open settlement source"
        metrics={[
          { label: 'Route', value: '/v9/validation', hint: 'projection surface' },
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
          { label: 'Gate', value: 'read-only projection', hint: 'no marketplace / settlement' },
          { label: 'Runtime', value: 'none', hint: 'failure is contained' },
          { label: 'Marketplace', value: 'off', hint: 'no trading or settlement path' },
        ]}
      />

      <V8SectionPanel kicker="Error" title="Projection could not be loaded" summary="Retry after repairing the upstream record or route input.">
        <div className="rounded-[1.25rem] border border-rose-400/20 bg-rose-500/10 p-5 text-rose-50">
          <div className="text-xs uppercase tracking-[0.22em] text-rose-100/80">Failure</div>
          <div className="mt-2 text-lg font-semibold">Validation projection failed</div>
          <p className="mt-3 text-sm leading-6 text-rose-50/85">
            The server rejected the projection request or encountered an unexpected loading error.
          </p>
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}
