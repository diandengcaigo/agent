import Link from 'next/link'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import type { FederationPartnerView } from '@/server/v8/federation'
import { resolveSupplyChainGateState } from '@/server/v9/supply-chain'
import {
  getCapabilitySupplyChainSnapshot,
  type SupplyChainCapabilityEntry,
  type SupplyChainPartnerEntry,
  type SupplyChainRole,
} from '@/server/v9/supply-chain'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'

export const dynamic = 'force-dynamic'

type SupplyChainSearchParams = {
  orgId?: string
  role?: string
  q?: string
  partnerId?: string
  capabilityId?: string
  partnerStatus?: string
  capabilityType?: string
  lifecycleStatus?: string
  visibility?: string
  trustStatus?: string
  installEligibility?: string
  publishEligibility?: string
  invokeEligibility?: string
  v8Federation?: string
  v9CapabilitySupplyChain?: string
}

export default async function V9SupplyChainPage({
  searchParams,
}: {
  searchParams?: Promise<SupplyChainSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const v8FeatureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolveSupplyChainGateState(v8FeatureFlags, v9FeatureFlags, {
    v8Federation: params.v8Federation ?? null,
    v9CapabilitySupplyChain: params.v9CapabilitySupplyChain ?? null,
  })

  if (!gate.v8FederationEnabled || !gate.v9CapabilitySupplyChainEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP2"
          title="Federated Capability Supply Chain"
          titleAccent="first POC"
          summary="This read-first projection unifies skill and industry pack supply-chain state on top of V8 federation and registry sources. It stays default-off until both the federation gate and the V9 supply-chain gate are explicitly enabled."
          primaryHref="/v8/skills"
          primaryLabel="Open skill registry"
          secondaryHref="/docs/v9/v9-wp2-scope-intake-record"
          secondaryLabel="Open scope intake"
          metrics={[
            { label: 'Route', value: '/v9/supply-chain', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'dual default-off gate' },
            { label: 'Sources', value: '3', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Supply chain scope"
          sideItems={[
            `Org: ${organizationId}`,
            `Role: ${role}`,
            'Partner trust, capability source, and provenance projection stay hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.federation.enabled + v9.capabilitySupplyChain.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Install', value: 'off', hint: 'no invoke path' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Supply-chain route is locked"
          summary="The surface remains unavailable by default. Enabling federation and the V9 supply-chain flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Capability supply chain disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until both the existing federation feature flag and the V9 supply-chain flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.federation.enabled', v8FeatureFlags.federationEnabled],
                  ['v9.capabilitySupplyChain.enabled', v9FeatureFlags.capabilitySupplyChainEnabled],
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

  const snapshot = await getCapabilitySupplyChainSnapshot(
    { organizationId, role },
    {
      query,
      partnerId: params.partnerId?.trim(),
      capabilityId: params.capabilityId?.trim(),
    },
  )

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP2"
        title="Federated Capability Supply Chain"
        titleAccent="first POC"
        summary="A read-first org-scoped projection of partner trust, skill registry, and industry pack provenance. It reuses V8 federation and registry sources without creating a new runtime or invocation path."
        primaryHref="/v8/skills"
        primaryLabel="Open skill registry"
        secondaryHref="/v8/industry-packs"
        secondaryLabel="Open pack catalog"
        metrics={[
          { label: 'Partners', value: String(snapshot.summary.partners), hint: 'visible projections' },
          { label: 'Approved', value: String(snapshot.summary.approvedPartners), hint: 'trust passed' },
          { label: 'Capabilities', value: String(snapshot.summary.capabilities), hint: 'skills and packs' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Role: ${role}`,
          'Search, filter, and inspect partner trust and capability provenance projections.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/supply-chain', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first slice' },
          { label: 'Runtime', value: 'none', hint: 'no install / invoke' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the supply chain projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationId} />
            <input type="hidden" name="role" value={role} />
            {params.v8Federation ? <input type="hidden" name="v8Federation" value={params.v8Federation} /> : null}
            {params.v9CapabilitySupplyChain ? (
              <input type="hidden" name="v9CapabilitySupplyChain" value={params.v9CapabilitySupplyChain} />
            ) : null}
            {params.partnerStatus ? <input type="hidden" name="partnerStatus" value={params.partnerStatus} /> : null}
            {params.capabilityType ? <input type="hidden" name="capabilityType" value={params.capabilityType} /> : null}
            {params.lifecycleStatus ? <input type="hidden" name="lifecycleStatus" value={params.lifecycleStatus} /> : null}
            {params.visibility ? <input type="hidden" name="visibility" value={params.visibility} /> : null}
            {params.trustStatus ? <input type="hidden" name="trustStatus" value={params.trustStatus} /> : null}
            {params.installEligibility ? (
              <input type="hidden" name="installEligibility" value={params.installEligibility} />
            ) : null}
            {params.publishEligibility ? (
              <input type="hidden" name="publishEligibility" value={params.publishEligibility} />
            ) : null}
            {params.invokeEligibility ? (
              <input type="hidden" name="invokeEligibility" value={params.invokeEligibility} />
            ) : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search partners, skills, packs, trust, source, or provenance"
              aria-label="Search supply chain"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
            <Input
              name="partnerId"
              defaultValue={params.partnerId ?? ''}
              placeholder="Selected partner id"
              aria-label="Selected partner id"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
            <Input
              name="capabilityId"
              defaultValue={params.capabilityId ?? ''}
              placeholder="Selected capability id"
              aria-label="Selected capability id"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
          </div>
          <div className="flex gap-3">
            <Button type="submit" className="h-11 rounded-2xl px-5">
              Search
            </Button>
            <Link
              href={`/v9/supply-chain?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Projection"
        title="Partner, capability, and provenance tabs"
        summary="The tabs keep partner trust projection, submission projection, provenance, and lifecycle view separate while sharing the same org-scoped source boundary."
      >
        <Tabs defaultValue="partners" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="partners" className="rounded-full px-4 py-2 text-sm">
              Partners
            </TabsTrigger>
            <TabsTrigger value="capabilities" className="rounded-full px-4 py-2 text-sm">
              Capabilities
            </TabsTrigger>
            <TabsTrigger value="submissions" className="rounded-full px-4 py-2 text-sm">
              Submissions
            </TabsTrigger>
            <TabsTrigger value="provenance" className="rounded-full px-4 py-2 text-sm">
              Provenance
            </TabsTrigger>
            <TabsTrigger value="lifecycle" className="rounded-full px-4 py-2 text-sm">
              Lifecycle
            </TabsTrigger>
          </TabsList>

          <TabsContent value="partners" className="mt-0">
            <div className="grid gap-4">
              {snapshot.partners.length > 0 ? (
                snapshot.partners.map((partner) => <SupplyPartnerCard key={partner.id} partner={partner} organizationId={organizationId} role={role} />)
              ) : (
                <EmptyState title="No partners matched" message="No projected partner records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="capabilities" className="mt-0">
            <div className="grid gap-4">
              {snapshot.capabilities.length > 0 ? (
                snapshot.capabilities.map((capability) => (
                  <SupplyCapabilityCard
                    key={capability.id}
                    capability={capability}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState title="No capabilities matched" message="No projected capability records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="submissions" className="mt-0">
            <div className="grid gap-4">
              {snapshot.submissions.length > 0 ? (
                snapshot.submissions.map((submission) => (
                  <SubmissionCard
                    key={submission.id}
                    submission={submission}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState
                  title="No submissions projected"
                  message="The first POC keeps submissions as a read-only projection over the existing source registries."
                />
              )}
            </div>
          </TabsContent>

          <TabsContent value="provenance" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              <LineagePanel
                title="Partner sources"
                summary="V8 federation trust, evidence, boundary, and credential sources."
                items={snapshot.references.partnerSources}
              />
              <LineagePanel
                title="Capability sources"
                summary="Skill registry, industry pack catalog, and installation evidence sources."
                items={snapshot.references.capabilitySources}
              />
            </div>
          </TabsContent>

          <TabsContent value="lifecycle" className="mt-0">
            <LifecyclePanel capabilities={snapshot.capabilities} />
          </TabsContent>
        </Tabs>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-[1fr_1fr]">
        <DetailPanel
          title="Selected partner"
          kicker="Trust"
          summary="Trust, boundary, credential, and evidence remain attached to the projection."
        >
          {snapshot.selectedPartner ? (
            <PartnerDetail partner={snapshot.selectedPartner} />
          ) : (
            <EmptyState
              title="No partner selected"
              message="Select a partner by passing partnerId in the query string."
            />
          )}
        </DetailPanel>

        <DetailPanel
          title="Selected capability"
          kicker="Provenance"
          summary="Capability data is surfaced as a read-only supply-chain entry only."
        >
          {snapshot.selectedCapability ? (
            <CapabilityDetail capability={snapshot.selectedCapability} />
          ) : (
            <EmptyState
              title="No capability selected"
              message="Select a capability by passing capabilityId in the query string."
            />
          )}
        </DetailPanel>
      </div>
    </V8Shell>
  )
}

function SupplyPartnerCard({
  partner,
  organizationId,
  role,
}: {
  partner: SupplyChainPartnerEntry
  organizationId: string
  role: SupplyChainRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{partner.name}</CardTitle>
            <CardDescription className="text-slate-300">{partner.partnerType}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {partner.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Trust level: {partner.trustLevel}</div>
        <div>Trust decision: {partner.trustDecision ?? 'none'}</div>
        <div>Evidence: {partner.evidenceCount}</div>
        <div>Credential: {partner.credentialStatus ?? 'none'}</div>
        <div>Source: {partner.sourceType} · {partner.sourceVersion}</div>
        <div>Last synchronized: {formatTime(partner.sourceUpdatedAt)}</div>
        <div>Boundary version: {partner.boundaryVersion ?? 'none'}</div>
        <div>Trust policy version: {partner.trustPolicyVersion ?? 'none'}</div>
        {partner.status === 'SUSPENDED' ? (
          <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-amber-100">
            Suspended partner
          </div>
        ) : null}
        {partner.status === 'REVOKED' ? (
          <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-rose-100">
            Revoked partner
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/supply-chain?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&partnerId=${encodeURIComponent(partner.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          <Link
            href={`/v8/federation/partners/${encodeURIComponent(partner.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Open source record
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function SupplyCapabilityCard({
  capability,
  organizationId,
  role,
}: {
  capability: SupplyChainCapabilityEntry
  organizationId: string
  role: SupplyChainRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{capability.name}</CardTitle>
            <CardDescription className="text-slate-300">{capability.description}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {capability.capabilityType}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Version: {capability.version}</div>
        <div>Lifecycle: {capability.lifecycleStatus}</div>
        <div>Visibility: {capability.visibility}</div>
        <div>Trust status: {capability.trustStatus}</div>
        <div>Publish eligibility: {capability.publishEligibility}</div>
        <div>Install eligibility: {capability.installEligibility}</div>
        <div>Invoke eligibility: {capability.invokeEligibility}</div>
        <div>Source: {capability.sourceSystem}</div>
        <div>Source version: {capability.sourceVersion}</div>
        <div>Last synchronized: {formatTime(capability.sourceUpdatedAt)}</div>
        <div>Provenance: {capability.provenanceStatus}</div>
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Trust bundle</div>
          <div className="mt-2 grid gap-1">
            <div>Publisher: {capability.trust.publisher}</div>
            <div>Issuer: {capability.trust.issuer}</div>
            <div>Digest: {capability.trust.artifactDigest.slice(0, 16)}</div>
            <div>Evidence refs: {capability.trust.evidenceRefs.length}</div>
            <div>Version chain: {capability.trust.versionTrustChain.join(' · ')}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline" className="border-white/15 text-slate-200">
              verification {capability.trust.verificationStatus}
            </Badge>
            <Badge variant="outline" className="border-white/15 text-slate-200">
              revocation {capability.trust.revocationStatus}
            </Badge>
          </div>
        </div>
        {capability.lifecycleStatus === 'DEPRECATED' ? (
          <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-amber-100">
            Deprecated capability
          </div>
        ) : null}
        {capability.lifecycleStatus === 'REVOKED' ? (
          <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-rose-100">
            Revoked capability
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/supply-chain?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&capabilityId=${encodeURIComponent(capability.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          {capability.capabilityType === 'SKILL' ? (
            <Link
              href="/v8/skills"
              className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
            >
              Open source registry
            </Link>
          ) : (
            <Link
              href="/v8/industry-packs"
              className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
            >
              Open source registry
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function SubmissionCard({
  submission,
  organizationId,
  role,
}: {
  submission: {
    id: string
    capabilityType: 'SKILL' | 'INDUSTRY_PACK'
    name: string
    partnerLabel: string
    sourceType: string
    sourceId: string
    sourceVersion: string
    reviewStatus: string
    trustStatus: string
    provenanceStatus: string
    publishEligibility: string
    installEligibility: string
    invokeEligibility: string
    submittedAt: number
    reviewedAt: number
    publishedAt: number | null
    projectionGeneratedAt: number
    notes: string
  }
  organizationId: string
  role: SupplyChainRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{submission.name}</CardTitle>
            <CardDescription className="text-slate-300">{submission.partnerLabel}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {submission.reviewStatus}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Capability type: {submission.capabilityType}</div>
        <div>Source: {submission.sourceType}</div>
        <div>Source id: {submission.sourceId}</div>
        <div>Source version: {submission.sourceVersion}</div>
        <div>Trust status: {submission.trustStatus}</div>
        <div>Provenance status: {submission.provenanceStatus}</div>
        <div>Publish eligibility: {submission.publishEligibility}</div>
        <div>Install eligibility: {submission.installEligibility}</div>
        <div>Invoke eligibility: {submission.invokeEligibility}</div>
        <div>Submitted: {formatTime(submission.submittedAt)}</div>
        <div>Reviewed: {formatTime(submission.reviewedAt)}</div>
        <div>Published: {formatTime(submission.publishedAt)}</div>
        <div>Projection generated: {formatTime(submission.projectionGeneratedAt)}</div>
        <div>{submission.notes}</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/supply-chain?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&capabilityId=${encodeURIComponent(submission.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect capability
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function DetailPanel({
  kicker,
  title,
  summary,
  children,
}: {
  kicker: string
  title: string
  summary: string
  children: ReactNode
}) {
  return (
    <V8SectionPanel kicker={kicker} title={title} summary={summary}>
      {children}
    </V8SectionPanel>
  )
}

function PartnerDetail({ partner }: { partner: FederationPartnerView }) {
  return (
    <div className="grid gap-4">
      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">{partner.name}</CardTitle>
          <CardDescription className="text-slate-300">
            {partner.status} · trust {partner.trustLevel} · {partner.credentialStatus ?? 'no credential'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Trust decision: {partner.trustReview.decision ?? 'none'}</div>
          <div>Decision reason: {partner.trustReview.decisionReason ?? 'none'}</div>
          <div>Evidence count: {partner.evidence.length}</div>
          <div>Boundary version: {partner.boundaryVersion ?? 'none'}</div>
          <div>Source type: V8 Federation</div>
          <div>Source version: {partner.trustPolicyVersion ?? 'v1'}</div>
          <div>Last synchronized: {formatTime(partner.updatedAt)}</div>
          <div>Runtime verification checks: {partner.runtimeVerification.length}</div>
          {partner.status === 'SUSPENDED' ? (
            <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-amber-100">
              Suspended partner projection
            </div>
          ) : null}
          {partner.status === 'REVOKED' ? (
            <div className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs uppercase tracking-[0.18em] text-rose-100">
              Revoked partner projection
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">Evidence and lineage</CardTitle>
          <CardDescription className="text-slate-300">The projection only surfaces references already present in the V8 source records.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Evidence package hash: {partner.evidencePackage.checksums.packageHash.slice(0, 16)}</div>
          <div>Manifest hash: {partner.evidencePackage.checksums.manifestHash.slice(0, 16)}</div>
          <div>Lineage hash: {partner.evidencePackage.checksums.lineageHash.slice(0, 16)}</div>
          <div>Audit events: {partner.auditTimeline.length}</div>
        </CardContent>
      </Card>
    </div>
  )
}

function CapabilityDetail({ capability }: { capability: SupplyChainCapabilityEntry }) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="text-base">{capability.name}</CardTitle>
        <CardDescription className="text-slate-300">{capability.description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm text-slate-300">
        <div>Type: {capability.capabilityType}</div>
        <div>Version: {capability.version}</div>
        <div>Lifecycle: {capability.lifecycleStatus}</div>
        <div>Visibility: {capability.visibility}</div>
        <div>Trust status: {capability.trustStatus}</div>
        <div>Publish eligibility: {capability.publishEligibility}</div>
        <div>Install eligibility: {capability.installEligibility}</div>
        <div>Invoke eligibility: {capability.invokeEligibility}</div>
        <div>Data classification: {capability.dataClassification}</div>
        <div>Runtime boundary: {capability.runtimeBoundary}</div>
        <div>Evidence requirement: {capability.evidenceRequirement}</div>
        <div>Provenance status: {capability.provenanceStatus}</div>
        <div>Source type: {capability.sourceType}</div>
        <div>Source ID: {capability.sourceId}</div>
        <div>Source version: {capability.sourceVersion}</div>
        <div>Last synchronized: {formatTime(capability.sourceUpdatedAt)}</div>
        <div>Projection generated: {formatTime(capability.projectionGeneratedAt)}</div>
        <div>Source reference: {capability.sourceReference}</div>
        <div>Owner label: {capability.ownerLabel}</div>
        <div>Installation status: {capability.installationStatus ?? 'n/a'}</div>
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Trust bundle</div>
          <div className="mt-2 grid gap-1">
            <div>Publisher: {capability.trust.publisher}</div>
            <div>Issuer: {capability.trust.issuer}</div>
            <div>Digest: {capability.trust.artifactDigest.slice(0, 16)}</div>
            <div>Evidence refs: {capability.trust.evidenceRefs.length}</div>
            <div>Version chain: {capability.trust.versionTrustChain.join(' · ')}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="outline" className="border-white/15 text-slate-200">
              verification {capability.trust.verificationStatus}
            </Badge>
            <Badge variant="outline" className="border-white/15 text-slate-200">
              revocation {capability.trust.revocationStatus}
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function LineagePanel({
  title,
  summary,
  items,
}: {
  title: string
  summary: string
  items: string[]
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription className="text-slate-300">{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Badge key={item} variant="outline" className="border-white/15 text-slate-200">
            {item}
          </Badge>
        ))}
      </CardContent>
    </Card>
  )
}

function LifecyclePanel({ capabilities }: { capabilities: SupplyChainCapabilityEntry[] }) {
  const grouped = new Map<string, SupplyChainCapabilityEntry[]>()
  for (const capability of capabilities) {
    const list = grouped.get(capability.lifecycleStatus) ?? []
    list.push(capability)
    grouped.set(capability.lifecycleStatus, list)
  }

  const orderedStatuses = ['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'SUSPENDED', 'DEPRECATED', 'REVOKED']

  return (
    <div className="grid gap-4">
      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">Lifecycle matrix</CardTitle>
          <CardDescription className="text-slate-300">
            Capability lifecycle stays projection-only in WP2. Publish and install remain gated by existing source registries.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {orderedStatuses.map((status) => (
            <div key={status} className="rounded-2xl border border-white/10 bg-black/10 p-4">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{status}</div>
              <div className="mt-2 text-2xl font-semibold text-white">{grouped.get(status)?.length ?? 0}</div>
              <div className="mt-2 text-sm text-slate-300">{describeLifecycleStatus(status)}</div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">Eligibility rules</CardTitle>
          <CardDescription className="text-slate-300">Read-only lifecycle view keeps install and invoke eligibility projected from the source registries.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Draft and review states are never installable or invokable.</div>
          <div>Published records remain visible only through the existing source registry controls.</div>
          <div>Suspended or revoked records retain audit visibility and lose normal eligibility.</div>
          <div>Deprecated records remain visible with warning state and controlled eligibility.</div>
        </CardContent>
      </Card>
    </div>
  )
}

function describeLifecycleStatus(status: string): string {
  switch (status) {
    case 'DRAFT':
      return 'Not visible for normal discovery.'
    case 'UNDER_REVIEW':
      return 'Visible to review roles only.'
    case 'APPROVED':
      return 'Visible but not yet published.'
    case 'PUBLISHED':
      return 'Normal projection state.'
    case 'SUSPENDED':
      return 'Hidden or warning-only.'
    case 'DEPRECATED':
      return 'Visible with warning and controlled eligibility.'
    case 'REVOKED':
      return 'Audit-only or hidden.'
    default:
      return 'Unknown lifecycle state.'
  }
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
      <div className="font-medium text-white">{title}</div>
      <p className="mt-2 leading-6">{message}</p>
    </div>
  )
}

function normalizeRole(role: string): SupplyChainRole {
  if (role === 'viewer' || role === 'member' || role === 'admin' || role === 'owner') {
    return role
  }
  return 'member'
}

function formatTime(value: number | null | undefined): string {
  if (!value || value <= 0) return 'unknown'
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}
