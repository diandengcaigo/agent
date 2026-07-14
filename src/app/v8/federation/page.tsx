import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { FederationOpsPanel } from './federation-write-panels'

export const dynamic = 'force-dynamic'

type FederationSearchParams = {
  orgId?: string
  partnerId?: string
  role?: string
}

export default async function V8FederationPage({
  searchParams,
}: {
  searchParams?: Promise<FederationSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const featureFlags = getV8FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')

  const partnerSummary = featureFlags.federationEnabled
    ? await listFederationPartners({ organizationId, role })
    : { total: 0, active: 0, approved: 0, revoked: 0, partners: [] }
  const selectedPartnerId = params.partnerId?.trim() || partnerSummary.partners[0]?.id || ''
  const selectedPartner =
    featureFlags.federationEnabled && selectedPartnerId
      ? await getFederationPartnerView({ organizationId, role }, selectedPartnerId)
      : null

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP11"
        title="Federation and partner onboarding"
        titleAccent="first POC"
        summary="Partner onboarding keeps identity, evidence, boundary controls, restricted credentials, and revocation in one deterministic federation surface. The runtime stays default-off and only exposes a controlled onboarding lane."
        primaryHref="/v8/docs/partner-onboarding-evidence"
        primaryLabel="Open evidence record"
        secondaryHref="/v8/docs/federation-runtime-hardening"
        secondaryLabel="Open hardening note"
        metrics={[
          { label: 'Partners', value: String(partnerSummary.total), hint: 'org-scoped roster' },
          { label: 'Active', value: String(partnerSummary.active), hint: 'restricted access' },
          { label: 'Approved', value: String(partnerSummary.approved), hint: 'deterministic trust' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Role: ${role}`,
          'Create partner, submit evidence, review trust, issue credential, and revoke access.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v8/federation', hint: 'canonical surface' },
          { label: 'Mode', value: featureFlags.federationEnabled ? 'enabled' : 'gated', hint: 'default-off' },
          { label: 'Boundary', value: featureFlags.federationBoundaryEnforcement ? 'on' : 'off', hint: 'controlled allowlist' },
        ]}
      />

      <V8SectionPanel kicker="Scope" title="Controlled partner trust surface" summary="The first POC keeps partner onboarding, evidence, boundary, credential, and evidence-package operations in one org-scoped runtime surface.">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { label: 'Roster', value: String(partnerSummary.total), note: 'partner entries' },
            { label: 'Lifecycle', value: String(partnerSummary.active), note: 'active access' },
            { label: 'Trust', value: String(partnerSummary.approved), note: 'approved or active' },
          ].map((item) => (
            <div key={item.label} className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.label}</div>
              <div className="mt-2 text-3xl font-semibold text-white">{item.value}</div>
              <div className="mt-1 text-sm text-slate-300">{item.note}</div>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      {!featureFlags.federationEnabled ? (
        <V8SectionPanel
          kicker="Gate"
          title="Federation route is locked"
          summary="The partner onboarding surface exists in the codebase, but the live runtime stays behind a default-off feature flag until explicitly enabled."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Federation capability disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The onboarding lane remains visible for operators, but partner creation, evidence submission, boundary enforcement, and credential issuance stay hidden while the flag is off.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ['v8.federation.enabled', featureFlags.federationEnabled],
                  ['v8.federation.partnerOnboarding', featureFlags.federationPartnerOnboarding],
                  ['v8.federation.boundaryEnforcement', featureFlags.federationBoundaryEnforcement],
                  ['v8.federation.credentialIssuance', featureFlags.federationCredentialIssuance],
                  ['v8.federation.evidencePackage', featureFlags.federationEvidencePackage],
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
      ) : (
        <>
          <V8SectionPanel
            kicker="Operations"
            title="Onboard partner and issue restricted access"
            summary="Create a partner, submit evidence, run a deterministic trust review, configure the boundary, and issue a scoped credential from the same view."
          >
            <FederationOpsPanel
              partners={partnerSummary.partners}
              organizationId={organizationId}
              role={role}
              writesEnabled={featureFlags.federationPartnerOnboarding}
              boundaryEnabled={featureFlags.federationBoundaryEnforcement}
              credentialEnabled={featureFlags.federationCredentialIssuance}
              evidencePackageEnabled={featureFlags.federationEvidencePackage}
              initialPartnerId={selectedPartnerId || undefined}
            />
          </V8SectionPanel>

          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel kicker="Roster" title="Partner catalog" summary="The roster stays org-scoped, with approval and revocation state visible from the same runtime lane.">
              <div className="grid gap-4">
                {partnerSummary.partners.length > 0 ? (
                  partnerSummary.partners.map((partner) => (
                    <Card key={partner.id} className="border-white/10 bg-white/5 text-slate-50">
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
                        <div>Boundary version: {partner.boundaryVersion ?? 'none'}</div>
                        <Link
                          href={`/v8/federation/partners/${encodeURIComponent(partner.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
                          className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
                        >
                          Open partner
                        </Link>
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
                    No partners yet. Create the first partner to start the onboarding flow.
                  </div>
                )}
              </div>
            </V8SectionPanel>

            <V8SectionPanel
              kicker="Evidence"
              title="Selected partner detail"
              summary="Trust review, boundary verification, evidence package, and lineage remain attached to the selected partner."
            >
              {selectedPartner ? (
                <div className="grid gap-4">
                  <Card className="border-white/10 bg-white/5 text-slate-50">
                    <CardHeader>
                      <CardTitle className="text-base">{selectedPartner.name}</CardTitle>
                      <CardDescription className="text-slate-300">
                        {selectedPartner.status} · trust {selectedPartner.trustLevel} · {selectedPartner.credentialStatus ?? 'no credential'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-sm text-slate-300">
                      <div>Trust decision: {selectedPartner.trustReview.decision ?? 'none'}</div>
                      <div>Decision reason: {selectedPartner.trustReview.decisionReason ?? 'none'}</div>
                      <div>Evidence count: {selectedPartner.evidence.length}</div>
                      <div>Boundary version: {selectedPartner.boundaryVersion ?? 'none'}</div>
                    </CardContent>
                  </Card>

                  <Card className="border-white/10 bg-white/5 text-slate-50">
                    <CardHeader>
                      <CardTitle className="text-base">Boundary verification</CardTitle>
                      <CardDescription className="text-slate-300">
                        The runtime denies unauthorized access before the partner can execute work.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-2">
                      {selectedPartner.runtimeVerification.map((check) => (
                        <div key={check.label} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium text-white">{check.label}</div>
                            <Badge variant="outline" className="border-white/15 text-slate-200">
                              {check.result}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs leading-6 text-slate-300">{check.message}</p>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card className="border-white/10 bg-white/5 text-slate-50">
                    <CardHeader>
                      <CardTitle className="text-base">Evidence package</CardTitle>
                      <CardDescription className="text-slate-300">
                        Manifest, lineage, and audit timeline stay bundled for controlled export.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-sm text-slate-300">
                      <div>Manifest hash: {selectedPartner.evidencePackage.checksums.manifestHash.slice(0, 16)}</div>
                      <div>Package hash: {selectedPartner.evidencePackage.checksums.packageHash.slice(0, 16)}</div>
                      <div>Lineage hash: {selectedPartner.evidencePackage.checksums.lineageHash.slice(0, 16)}</div>
                      <Link
                        href={`/v8/federation/partners/${encodeURIComponent(selectedPartner.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
                        className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
                      >
                        Open selected partner view
                      </Link>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
                  No partner is selected yet. Create a partner to inspect evidence, boundary checks, and lineage.
                </div>
              )}
            </V8SectionPanel>
          </div>
        </>
      )}
    </V8Shell>
  )
}

function normalizeRole(role: string): 'viewer' | 'member' | 'admin' | 'owner' {
  if (role === 'viewer' || role === 'member' || role === 'admin' || role === 'owner') {
    return role
  }
  return 'member'
}
