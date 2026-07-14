import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getFederationPartnerView, listFederationPartners } from '@/server/v8/federation'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../../v8-ui'
import { FederationOpsPanel } from '../../federation-write-panels'

export const dynamic = 'force-dynamic'

type FederationSearchParams = {
  orgId?: string
  role?: string
}

export default async function FederationPartnerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams?: Promise<FederationSearchParams>
}) {
  const { id } = await params
  const query = (await searchParams) ?? {}
  const headerList = await headers()
  const featureFlags = getV8FeatureFlags()
  const organizationId = query.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(query.role ?? headerList.get('x-org-role') ?? 'member')

  const roster = featureFlags.federationEnabled
    ? await listFederationPartners({ organizationId, role })
    : { total: 0, active: 0, approved: 0, revoked: 0, partners: [] }
  const partner = featureFlags.federationEnabled ? await getFederationPartnerView({ organizationId, role }, id) : null

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP11"
        title="Federation partner detail"
        titleAccent="first POC"
        summary="This view keeps one partner's identity, evidence, boundary, credential, lineage, and audit timeline in a controlled org-scoped lane."
        primaryHref="/v8/federation"
        primaryLabel="Back to federation"
        secondaryHref="/v8/docs/partner-onboarding-evidence"
        secondaryLabel="Open evidence record"
        metrics={[
          { label: 'Roster', value: String(roster.total), hint: 'org-scoped partners' },
          { label: 'Active', value: String(roster.active), hint: 'restricted access' },
          { label: 'Approved', value: String(roster.approved), hint: 'trust decisions' },
        ]}
        sideTitle="Selected partner"
        sideItems={[`Partner: ${id}`, `Org: ${organizationId}`, `Role: ${role}`]}
        sideStats={[
          { label: 'Route', value: '/v8/federation/partners/:id', hint: 'detail surface' },
          { label: 'Mode', value: featureFlags.federationEnabled ? 'enabled' : 'gated', hint: 'default-off' },
          { label: 'Boundary', value: featureFlags.federationBoundaryEnforcement ? 'on' : 'off', hint: 'deny by default' },
        ]}
      />

      {!featureFlags.federationEnabled ? (
        <V8SectionPanel kicker="Gate" title="Federation partner detail is locked" summary="The detail lane stays visible but inactive until federation is explicitly enabled.">
          <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
            <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
            <div className="mt-2 text-lg font-semibold">Federation capability disabled</div>
            <p className="mt-3 text-sm leading-6 text-amber-50/85">
              The partner detail page remains visible for operators, but the live trust review and boundary controls are not active while the feature flag is off.
            </p>
          </div>
        </V8SectionPanel>
      ) : partner ? (
        <div className="grid gap-8 xl:grid-cols-2">
          <V8SectionPanel kicker="Operations" title="Partner lifecycle actions" summary="The same live partner can be reviewed, bounded, activated, suspended, resumed, or revoked from this lane.">
            <FederationOpsPanel
              partners={roster.partners}
              organizationId={organizationId}
              role={role}
              writesEnabled={featureFlags.federationPartnerOnboarding}
              boundaryEnabled={featureFlags.federationBoundaryEnforcement}
              credentialEnabled={featureFlags.federationCredentialIssuance}
              evidencePackageEnabled={featureFlags.federationEvidencePackage}
              initialPartnerId={id}
            />
          </V8SectionPanel>

          <V8SectionPanel kicker="Evidence" title="Trust, boundary, and lineage" summary="The partner detail page keeps the evidence package readable without exposing parallel runtime state.">
            <div className="grid gap-4">
              <Card className="border-white/10 bg-white/5 text-slate-50">
                <CardHeader>
                  <CardTitle className="text-base">{partner.name}</CardTitle>
                  <CardDescription className="text-slate-300">
                    {partner.status} · trust {partner.trustLevel} · {partner.credentialStatus ?? 'no credential'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm text-slate-300">
                  <div>Partner type: {partner.partnerType}</div>
                  <div>Trust decision: {partner.trustReview.decision ?? 'none'}</div>
                  <div>Decision reason: {partner.trustReview.decisionReason ?? 'none'}</div>
                  <div>Evidence snapshot: {partner.trustReview.evidenceSnapshotHash ?? 'none'}</div>
                </CardContent>
              </Card>

              <Card className="border-white/10 bg-white/5 text-slate-50">
                <CardHeader>
                  <CardTitle className="text-base">Evidence records</CardTitle>
                  <CardDescription className="text-slate-300">Identity, security, data, runtime, contact, and incident evidence remain versioned.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  {partner.evidence.map((item) => (
                    <div key={item.id} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-medium text-white">{item.evidenceType}</div>
                        <Badge variant="outline" className="border-white/15 text-slate-200">
                          {item.verificationStatus}
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs leading-6 text-slate-300">
                        {item.sourceRef} · {item.checksum.slice(0, 12)}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-white/10 bg-white/5 text-slate-50">
                <CardHeader>
                  <CardTitle className="text-base">Boundary and credential</CardTitle>
                  <CardDescription className="text-slate-300">Allowed organizations, projects, capabilities, tools, and credentials stay in the runtime record.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm text-slate-300">
                  <div>Boundary version: {partner.boundaryVersion ?? 'none'}</div>
                  <div>Boundary count: {partner.boundaries.length}</div>
                  <div>Credential status: {partner.credentialStatus ?? 'none'}</div>
                  <div>Credential expires: {partner.credentialExpiresAt ? new Date(partner.credentialExpiresAt).toLocaleString() : 'none'}</div>
                </CardContent>
              </Card>

              <Card className="border-white/10 bg-white/5 text-slate-50">
                <CardHeader>
                  <CardTitle className="text-base">Lineage and audit</CardTitle>
                  <CardDescription className="text-slate-300">Every transition keeps a lineage entry and an audit trail.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3">
                  {partner.lineage.slice(0, 8).map((entry) => (
                    <div key={entry.id} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-300">
                      <div className="font-medium text-white">{entry.label}</div>
                      <div className="mt-1 text-xs leading-6 text-slate-400">
                        {entry.kind} · {entry.detail}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </V8SectionPanel>
        </div>
      ) : (
        <V8SectionPanel kicker="Missing" title="Partner not found" summary="The selected partner does not exist in this organization scope.">
          <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
            No partner with id <span className="font-mono text-white">{id}</span> exists for this organization.
            <div className="mt-3">
              <Link href="/v8/federation" className="inline-flex rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15">
                Back to federation
              </Link>
            </div>
          </div>
        </V8SectionPanel>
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
