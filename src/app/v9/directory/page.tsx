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
import { resolveDirectoryGateState } from '@/server/v9/directory/directory-gate'
import {
  getFederatedDirectorySnapshot,
  type FederatedDirectoryCapabilityEntry,
  type FederatedDirectoryPartnerEntry,
  type DirectoryRole,
} from '@/server/v9/directory'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'

export const dynamic = 'force-dynamic'

type DirectorySearchParams = {
  orgId?: string
  role?: string
  q?: string
  partnerId?: string
  capabilityId?: string
  partnerStatus?: string
  capabilityType?: string
  capabilityStatus?: string
  visibility?: string
  installEligibility?: string
  invokeEligibility?: string
  v8Federation?: string
  v9FederatedDirectory?: string
}

export default async function V9DirectoryPage({
  searchParams,
}: {
  searchParams?: Promise<DirectorySearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const featureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolveDirectoryGateState(featureFlags, v9FeatureFlags, {
    v8Federation: params.v8Federation ?? null,
    v9FederatedDirectory: params.v9FederatedDirectory ?? null,
  })

  if (!gate.v8FederationEnabled || !gate.v9FederatedDirectoryEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP1"
          title="Federated Partner and Capability Directory"
          titleAccent="first POC"
          summary="This directory is a projection layer over V8 federation, skill, and industry pack sources. It stays default-off until both the federation gate and the V9 directory gate are explicitly enabled."
          primaryHref="/v8/federation"
          primaryLabel="Open federation source"
          secondaryHref="/docs/v9/v9-wp1-scope-intake-record"
          secondaryLabel="Open scope intake"
          metrics={[
            { label: 'Route', value: '/v9/directory', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'dual default-off gate' },
            { label: 'Sources', value: '3', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Directory scope"
          sideItems={[
            `Org: ${organizationId}`,
            `Role: ${role}`,
            'Federation, skill, and pack projections are wired in but hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.federation.enabled + v9.federatedDirectory.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Install', value: 'off', hint: 'no invoke path' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Directory route is locked"
          summary="The surface remains unavailable by default. Enabling federation and the V9 directory flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Federated directory disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until both the existing federation feature flag and the V9 directory feature flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.federation.enabled', featureFlags.federationEnabled],
                  ['v9.federatedDirectory.enabled', v9FeatureFlags.federatedDirectoryEnabled],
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

  const snapshot = await getFederatedDirectorySnapshot(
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
        kicker="WP1"
        title="Federated Partner and Capability Directory"
        titleAccent="first POC"
        summary="A read-first org-scoped projection of partner trust and capability metadata. It reuses V8 federation, skill, and industry pack sources without creating a new runtime or invocation path."
        primaryHref="/v8/federation"
        primaryLabel="Open federation source"
        secondaryHref="/v8/skills"
        secondaryLabel="Open skill registry"
        metrics={[
          { label: 'Partners', value: String(snapshot.summary.partners), hint: 'visible projections' },
          { label: 'Approved', value: String(snapshot.summary.approvedPartners), hint: 'trust passed' },
          { label: 'Capabilities', value: String(snapshot.summary.capabilities), hint: 'skills and packs' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Role: ${role}`,
          'Search, filter, and inspect partner and capability projections.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/directory', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first POC' },
          { label: 'Runtime', value: 'none', hint: 'no install / invoke' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationId} />
            <input type="hidden" name="role" value={role} />
            {params.v8Federation ? <input type="hidden" name="v8Federation" value={params.v8Federation} /> : null}
            {params.v9FederatedDirectory ? (
              <input type="hidden" name="v9FederatedDirectory" value={params.v9FederatedDirectory} />
            ) : null}
            {params.partnerStatus ? <input type="hidden" name="partnerStatus" value={params.partnerStatus} /> : null}
            {params.capabilityType ? <input type="hidden" name="capabilityType" value={params.capabilityType} /> : null}
            {params.capabilityStatus ? <input type="hidden" name="capabilityStatus" value={params.capabilityStatus} /> : null}
            {params.visibility ? <input type="hidden" name="visibility" value={params.visibility} /> : null}
            {params.installEligibility ? (
              <input type="hidden" name="installEligibility" value={params.installEligibility} />
            ) : null}
            {params.invokeEligibility ? (
              <input type="hidden" name="invokeEligibility" value={params.invokeEligibility} />
            ) : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search partners, skills, packs, trust, or versions"
              aria-label="Search directory"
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
              href={`/v9/directory?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Directory"
        title="Partner and capability tabs"
        summary="The two primary tabs keep partner discovery and capability discovery separate while still using the same org-scoped projection layer."
      >
        <Tabs defaultValue="partners" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="partners" className="rounded-full px-4 py-2 text-sm">
              Partners
            </TabsTrigger>
            <TabsTrigger value="capabilities" className="rounded-full px-4 py-2 text-sm">
              Capabilities
            </TabsTrigger>
          </TabsList>

          <TabsContent value="partners" className="mt-0">
            <div className="grid gap-4">
              {snapshot.partners.length > 0 ? (
                snapshot.partners.map((partner) => <PartnerCard key={partner.id} partner={partner} organizationId={organizationId} role={role} />)
              ) : (
                <EmptyState title="No partners matched" message="No projected partner records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="capabilities" className="mt-0">
            <div className="grid gap-4">
              {snapshot.capabilities.length > 0 ? (
                snapshot.capabilities.map((capability) => (
                  <CapabilityCard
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
        </Tabs>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-[1fr_1fr]">
        <DetailPanel
          title="Selected partner"
          kicker="Lineage"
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
          kicker="Projection"
          summary="Capability data is surfaced as a read-only directory entry only."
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

      <V8SectionPanel
        kicker="Reuse boundary"
        title="Existing authority sources"
        summary="The directory is built from existing V8 data paths and keeps the source of truth where it already lives."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader>
              <CardTitle className="text-base">Partner sources</CardTitle>
              <CardDescription className="text-slate-300">V8 federation, partner onboarding, trust evidence, and audit lineage.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {snapshot.references.partnerSources.map((ref) => (
                <Badge key={ref} variant="outline" className="border-white/15 text-slate-200">
                  {ref}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader>
              <CardTitle className="text-base">Capability sources</CardTitle>
              <CardDescription className="text-slate-300">Skill registry, built-in pack catalog, and existing database tables.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {snapshot.references.capabilitySources.map((ref) => (
                <Badge key={ref} variant="outline" className="border-white/15 text-slate-200">
                  {ref}
                </Badge>
              ))}
            </CardContent>
          </Card>
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function PartnerCard({
  partner,
  organizationId,
  role,
}: {
  partner: FederatedDirectoryPartnerEntry
  organizationId: string
  role: DirectoryRole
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
        <div>Evidence: {partner.evidenceCount}</div>
        <div>Credential: {partner.credentialStatus ?? 'none'}</div>
        <div>Source: {partner.sourceType} · {partner.sourceVersion}</div>
        <div>Last synchronized: {formatTime(partner.sourceUpdatedAt)}</div>
        <div>Boundary version: {partner.boundaryVersion ?? 'none'}</div>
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
            href={`/v9/directory?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&partnerId=${encodeURIComponent(partner.id)}`}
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

function CapabilityCard({
  capability,
  organizationId,
  role,
}: {
  capability: FederatedDirectoryCapabilityEntry
  organizationId: string
  role: DirectoryRole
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
        <div>Visibility: {capability.visibility}</div>
        <div>Source: {capability.sourceSystem}</div>
        <div>Source version: {capability.sourceVersion}</div>
        <div>Last synchronized: {formatTime(capability.sourceUpdatedAt)}</div>
        <div>Install eligibility: {capability.installEligibility}</div>
        <div>Invoke eligibility: {capability.invokeEligibility}</div>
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
            href={`/v9/directory?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&capabilityId=${encodeURIComponent(capability.id)}`}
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
          <CardDescription className="text-slate-300">The directory only surfaces references already present in the V8 source records.</CardDescription>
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

function CapabilityDetail({ capability }: { capability: FederatedDirectoryCapabilityEntry }) {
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
        <div>Trust requirement: {capability.trustRequirement}</div>
        <div>Install eligibility: {capability.installEligibility}</div>
        <div>Invoke eligibility: {capability.invokeEligibility}</div>
        <div>Data classification: {capability.dataClassification}</div>
        <div>Runtime boundary: {capability.runtimeBoundary}</div>
        <div>Evidence requirement: {capability.evidenceRequirement}</div>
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

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
      <div className="font-medium text-white">{title}</div>
      <p className="mt-2 leading-6">{message}</p>
    </div>
  )
}

function normalizeRole(role: string): DirectoryRole {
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
