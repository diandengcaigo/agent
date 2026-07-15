import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { getPartnerSettlementSnapshot, resolvePartnerSettlementGateState } from '@/server/v9/partner-settlement'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'

export const dynamic = 'force-dynamic'

type PartnerSettlementSearchParams = {
  orgId?: string
  role?: string
  q?: string
  projectId?: string
  partnerId?: string
  settlementDraftId?: string
  reputationSignalId?: string
  renewalSignalId?: string
  lifecycleFeedbackId?: string
  v8Commercialization?: string
  v8Federation?: string
  v9PartnerSettlement?: string
}

export default async function V9SettlementPage({
  searchParams,
}: {
  searchParams?: Promise<PartnerSettlementSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const v8FeatureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolvePartnerSettlementGateState(v8FeatureFlags, v9FeatureFlags, {
    v8Commercialization: params.v8Commercialization ?? null,
    v8Federation: params.v8Federation ?? null,
    v9PartnerSettlement: params.v9PartnerSettlement ?? null,
  })

  if (!gate.v8CommercializationEnabled || !gate.v8FederationEnabled || !gate.v9PartnerSettlementEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP5"
          title="Partner Settlement, Reputation, and Renewal"
          titleAccent="first slice"
          summary="This governed commercial close-loop composes settlement drafts, reputation signals, renewal signals, and partner lifecycle feedback on top of the existing commercialization, federation, audit, and evidence records. It stays default-off until commercialization, federation, and the V9 settlement gate are explicitly enabled."
          primaryHref="/v8/commercialization"
          primaryLabel="Open commercialization source"
          secondaryHref="/docs/v9/v9-wp5-scope-intake-record"
          secondaryLabel="Open scope intake"
          metrics={[
            { label: 'Route', value: '/v9/settlement', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'triple default-off gate' },
            { label: 'Sources', value: '3', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Settlement scope"
          sideItems={[
            `Org: ${organizationId}`,
            `Role: ${role}`,
            'Settlement drafts, reputation, and renewal projections stay hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.commercialization.enabled + v8.federation.enabled + v9.partnerSettlement.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Payment', value: 'off', hint: 'no payment or clearing path' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Settlement route is locked"
          summary="The surface remains unavailable by default. Enabling commercialization, federation, and the V9 settlement flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Partner settlement projection disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until the commercialization feature flag, the federation feature flag, and the V9 partner settlement feature flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.commercialization.enabled', v8FeatureFlags.commercializationEnabled],
                  ['v8.federation.enabled', v8FeatureFlags.federationEnabled],
                  ['v9.partnerSettlement.enabled', v9FeatureFlags.partnerSettlementEnabled],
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

  const snapshot = await getPartnerSettlementSnapshot(
    { organizationId, role },
    {
      query,
      projectId: params.projectId?.trim(),
      partnerId: params.partnerId?.trim(),
      settlementDraftId: params.settlementDraftId?.trim(),
      reputationSignalId: params.reputationSignalId?.trim(),
      renewalSignalId: params.renewalSignalId?.trim(),
      lifecycleFeedbackId: params.lifecycleFeedbackId?.trim(),
    },
  )

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP5"
        title="Partner Settlement, Reputation, and Renewal"
        titleAccent="first slice"
        summary="A read-first org-scoped projection of settlement drafts, reputation signals, renewal signals, and partner lifecycle feedback. It reuses V8 commercialization, V8 federation, audit, evidence, and project workspace records without creating a new runtime or payment path."
        primaryHref="/v8/commercialization"
        primaryLabel="Open commercialization source"
        secondaryHref="/v9/cost"
        secondaryLabel="Open cost boundary"
        metrics={[
          { label: 'Settlement drafts', value: String(snapshot.summary.settlementDraftCount), hint: 'projected records' },
          { label: 'Reputation signals', value: String(snapshot.summary.reputationSignalCount), hint: 'partner signals' },
          { label: 'Renewal signals', value: String(snapshot.summary.renewalSignalCount), hint: 'lifecycle signals' },
          { label: 'Eligible drafts', value: String(snapshot.summary.eligibleSettlementCount), hint: 'settlement-ready' },
          { label: 'Blocked drafts', value: String(snapshot.summary.blockedSettlementCount), hint: 'review boundary' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Project: ${snapshot.selectedProject?.project.name ?? 'none'}`,
          `Role: ${role}`,
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/settlement', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first slice' },
          { label: 'Payment', value: 'off', hint: 'no settlement execution' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the settlement projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationId} />
            <input type="hidden" name="role" value={role} />
            {params.v8Commercialization ? <input type="hidden" name="v8Commercialization" value={params.v8Commercialization} /> : null}
            {params.v8Federation ? <input type="hidden" name="v8Federation" value={params.v8Federation} /> : null}
            {params.v9PartnerSettlement ? <input type="hidden" name="v9PartnerSettlement" value={params.v9PartnerSettlement} /> : null}
            {params.projectId ? <input type="hidden" name="projectId" value={params.projectId} /> : null}
            {params.partnerId ? <input type="hidden" name="partnerId" value={params.partnerId} /> : null}
            {params.settlementDraftId ? <input type="hidden" name="settlementDraftId" value={params.settlementDraftId} /> : null}
            {params.reputationSignalId ? <input type="hidden" name="reputationSignalId" value={params.reputationSignalId} /> : null}
            {params.renewalSignalId ? <input type="hidden" name="renewalSignalId" value={params.renewalSignalId} /> : null}
            {params.lifecycleFeedbackId ? <input type="hidden" name="lifecycleFeedbackId" value={params.lifecycleFeedbackId} /> : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search settlement drafts, reputation, renewal, or feedback"
              aria-label="Search settlement"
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
              href={`/v9/settlement?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Projection"
        title="Settlement, reputation, renewal, and feedback tabs"
        summary="The tabs keep settlement drafts, reputation signals, renewal signals, and lifecycle feedback separate while sharing the same org-scoped source boundary."
      >
        <Tabs defaultValue="settlement" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="settlement" className="rounded-full px-4 py-2 text-sm">Settlement drafts</TabsTrigger>
            <TabsTrigger value="reputation" className="rounded-full px-4 py-2 text-sm">Reputation</TabsTrigger>
            <TabsTrigger value="renewal" className="rounded-full px-4 py-2 text-sm">Renewal</TabsTrigger>
            <TabsTrigger value="feedback" className="rounded-full px-4 py-2 text-sm">Lifecycle feedback</TabsTrigger>
          </TabsList>

          <TabsContent value="settlement" className="mt-0">
            <div className="grid gap-4">
              {snapshot.settlementDrafts.length > 0 ? (
                snapshot.settlementDrafts.map((draft) => (
                  <SettlementDraftCard
                    key={draft.id}
                    draft={draft}
                    selected={snapshot.selectedSettlementDraft?.id === draft.id}
                  />
                ))
              ) : (
                <EmptyState title="No settlement drafts matched" message="No projected settlement drafts matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="reputation" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.reputationSignals.length > 0 ? (
                snapshot.reputationSignals.map((signal) => (
                  <ReputationSignalCard
                    key={signal.id}
                    signal={signal}
                    selected={snapshot.selectedReputationSignal?.id === signal.id}
                  />
                ))
              ) : (
                <EmptyState title="No reputation signals matched" message="No projected reputation signals matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="renewal" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              {snapshot.renewalSignals.length > 0 ? (
                snapshot.renewalSignals.map((signal) => (
                  <RenewalSignalCard
                    key={signal.id}
                    signal={signal}
                    selected={snapshot.selectedRenewalSignal?.id === signal.id}
                  />
                ))
              ) : (
                <EmptyState title="No renewal signals matched" message="No projected renewal signals matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="feedback" className="mt-0">
            <div className="grid gap-4">
              {snapshot.lifecycleFeedback.length > 0 ? (
                snapshot.lifecycleFeedback.map((feedback) => (
                  <LifecycleFeedbackCard
                    key={feedback.id}
                    feedback={feedback}
                    selected={snapshot.selectedLifecycleFeedback?.id === feedback.id}
                  />
                ))
              ) : (
                <EmptyState title="No lifecycle feedback matched" message="No projected lifecycle feedback matched the current filter set." />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Evidence"
        title="Selected projection details"
        summary="The selected records are shown in a compact read-only block to make the commercial close-loop reviewable without exposing write actions."
      >
        <div className="grid gap-4 xl:grid-cols-3">
          <DetailCard
            title="Settlement draft"
            badge={snapshot.selectedSettlementDraft ? 'selected' : 'none'}
            rows={snapshot.selectedSettlementDraft ? [
              ['Project', snapshot.selectedSettlementDraft.projectName],
              ['Partner', snapshot.selectedSettlementDraft.partnerName],
              ['Status', snapshot.selectedSettlementDraft.settlementStatus],
              ['Eligibility', snapshot.selectedSettlementDraft.eligibilityStatus],
              ['Amount', formatMicros(snapshot.selectedSettlementDraft.amountMicros)],
              ['Usage units', `${snapshot.selectedSettlementDraft.usageUnits}`],
              ['Evidence ref', snapshot.selectedSettlementDraft.evidenceRef],
              ['Lineage ref', snapshot.selectedSettlementDraft.lineageRef],
              ['Cost lineage ref', snapshot.selectedSettlementDraft.costLineageRef],
              ['Trace chain', snapshot.selectedSettlementDraft.traceChain.join(' | ')],
              ['Eligibility reasons', snapshot.selectedSettlementDraft.eligibilityReasons.length > 0 ? snapshot.selectedSettlementDraft.eligibilityReasons.join('; ') : 'none'],
              ['Updated', formatDate(snapshot.selectedSettlementDraft.updatedAt)],
            ] : [['Status', 'No settlement draft selected']]}
          />
          <DetailCard
            title="Reputation signal"
            badge={snapshot.selectedReputationSignal ? 'selected' : 'none'}
            rows={snapshot.selectedReputationSignal ? [
              ['Partner', snapshot.selectedReputationSignal.partnerName],
              ['Trust level', snapshot.selectedReputationSignal.trustLevel],
              ['Partner status', snapshot.selectedReputationSignal.partnerStatus],
              ['Signal', snapshot.selectedReputationSignal.signal],
              ['Reason', snapshot.selectedReputationSignal.reason],
              ['Evidence count', `${snapshot.selectedReputationSignal.evidenceCount}`],
              ['Settlement drafts', `${snapshot.selectedReputationSignal.settlementDraftCount}`],
              ['Updated', formatDate(snapshot.selectedReputationSignal.updatedAt)],
            ] : [['Status', 'No reputation signal selected']]}
          />
          <DetailCard
            title="Renewal and feedback"
            badge={snapshot.selectedLifecycleFeedback ? 'selected' : 'none'}
            rows={snapshot.selectedRenewalSignal ? [
              ['Renewal partner', snapshot.selectedRenewalSignal.partnerName],
              ['Credential', snapshot.selectedRenewalSignal.credentialStatus ?? 'n/a'],
              ['Renewal signal', snapshot.selectedRenewalSignal.signal],
              ['Renewal reason', snapshot.selectedRenewalSignal.reason],
              ['Lifecycle feedback', snapshot.selectedLifecycleFeedback?.summary ?? 'none'],
              ['Feedback source', snapshot.selectedLifecycleFeedback?.sourceRef ?? 'none'],
              ['Feedback status', snapshot.selectedLifecycleFeedback?.status ?? 'none'],
              ['Updated', formatDate(snapshot.selectedRenewalSignal.updatedAt)],
            ] : [['Status', 'No renewal signal selected']]}
          />
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="POC"
        title="Evidence-backed settlement rationale"
        summary="This first POC keeps the commercial close-loop explainable by surfacing the lineage chain, eligibility reasons, and blocking states that gate review."
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader className="space-y-2">
              <CardTitle className="text-base">Trace chain</CardTitle>
              <CardDescription className="text-slate-300">The selected draft is bound to commercialization, cost attribution, partner identity, and evidence records.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-300">
              {snapshot.selectedSettlementDraft ? (
                snapshot.selectedSettlementDraft.traceChain.map((item) => <div key={item}>{item}</div>)
              ) : (
                <div>No trace chain selected</div>
              )}
            </CardContent>
          </Card>
          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader className="space-y-2">
              <CardTitle className="text-base">Review blockers</CardTitle>
              <CardDescription className="text-slate-300">Missing cost lineage, disputed usage, suspended partners, and revoked capability states stay visible as review reasons.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-300">
              {snapshot.selectedSettlementDraft ? (
                snapshot.selectedSettlementDraft.eligibilityReasons.length > 0 ? (
                  snapshot.selectedSettlementDraft.eligibilityReasons.map((reason) => <div key={reason}>{reason}</div>)
                ) : (
                  <div>No blockers recorded for the selected draft</div>
                )
              ) : (
                <div>No settlement draft selected</div>
              )}
            </CardContent>
          </Card>
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Beta"
        title="Reputation and renewal exception states"
        summary="The beta follow-up keeps eligibility, reputation, and renewal linked while surfacing the explicit exception states that suppress a clean commercial pass."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <MetricTile label="Revoked" value={String(snapshot.summary.revokedSettlementCount)} hint="partner revoked" />
          <MetricTile label="Deprecated" value={String(snapshot.summary.deprecatedCapabilitySettlementCount)} hint="capability review" />
          <MetricTile label="Mismatch" value={String(snapshot.summary.costEvidenceMismatchCount)} hint="cost evidence" />
          <MetricTile label="Stale" value={String(snapshot.summary.staleAttributionSettlementCount)} hint="attribution age" />
          <MetricTile label="Expired" value={String(snapshot.summary.expiredApprovalCount)} hint="approval window" />
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function SettlementDraftCard({
  draft,
  selected,
}: {
  draft: {
    id: string
    projectName: string
    partnerName: string
    settlementStatus: string
    eligibilityStatus: string
    eligibilityReasons: string[]
    amountMicros: number
    usageUnits: number
    evidenceRef: string
    lineageRef: string
    costLineageRef: string
    traceChain: string[]
    updatedAt: number
    summary: string
  }
  selected: boolean
}) {
  return (
    <Card className={selected ? 'border-cyan-300/40 bg-cyan-300/10 text-slate-50' : 'border-white/10 bg-white/5 text-slate-50'}>
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{draft.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{draft.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : draft.settlementStatus}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Project: {draft.projectName}</div>
        <div>Amount: {formatMicros(draft.amountMicros)}</div>
        <div>Usage units: {draft.usageUnits}</div>
        <div>Evidence ref: {draft.evidenceRef}</div>
        <div>Lineage ref: {draft.lineageRef}</div>
        <div>Updated: {formatDate(draft.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function ReputationSignalCard({
  signal,
  selected,
}: {
  signal: {
    id: string
    partnerName: string
    trustLevel: string
    partnerStatus: string
    signal: string
    reason: string
    evidenceCount: number
    settlementDraftCount: number
    updatedAt: number
    summary: string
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
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : signal.signal}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Trust level: {signal.trustLevel}</div>
        <div>Status: {signal.partnerStatus}</div>
        <div>Reason: {signal.reason}</div>
        <div>Evidence count: {signal.evidenceCount}</div>
        <div>Settlement drafts: {signal.settlementDraftCount}</div>
        <div>Updated: {formatDate(signal.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function RenewalSignalCard({
  signal,
  selected,
}: {
  signal: {
    id: string
    partnerName: string
    credentialStatus: string | null
    signal: string
    reason: string
    evidenceCount: number
    settlementDraftCount: number
    trustDecision: string | null
    updatedAt: number
    summary: string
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
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : signal.signal}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Credential: {signal.credentialStatus ?? 'n/a'}</div>
        <div>Trust decision: {signal.trustDecision ?? 'n/a'}</div>
        <div>Reason: {signal.reason}</div>
        <div>Evidence count: {signal.evidenceCount}</div>
        <div>Settlement drafts: {signal.settlementDraftCount}</div>
        <div>Updated: {formatDate(signal.updatedAt)}</div>
      </CardContent>
    </Card>
  )
}

function LifecycleFeedbackCard({
  feedback,
  selected,
}: {
  feedback: {
    id: string
    partnerName: string
    feedbackType: string
    sourceRef: string
    evidenceRef: string
    status: string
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
            <CardTitle className="text-base">{feedback.partnerName}</CardTitle>
            <CardDescription className="text-slate-300">{feedback.summary}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">{selected ? 'selected' : feedback.feedbackType}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Status: {feedback.status}</div>
        <div>Source ref: {feedback.sourceRef}</div>
        <div>Evidence ref: {feedback.evidenceRef}</div>
        <div>Recorded: {formatDate(feedback.createdAt)}</div>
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
