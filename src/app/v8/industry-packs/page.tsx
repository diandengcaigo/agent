import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { loadProtocolLabSnapshot } from '@/server/protocol-lab-service'
import { loadSovereignDataSnapshot } from '@/server/sovereign-data-service'
import { loadTrustedMarketplaceSnapshot } from '@/server/trusted-marketplace-service'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { PackOpsPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

export default async function V8IndustryPacksPage() {
  const [marketplace, protocolLab, sovereignData] = await Promise.all([
    loadTrustedMarketplaceSnapshot(),
    loadProtocolLabSnapshot(),
    loadSovereignDataSnapshot(),
  ])

  const packs = marketplace.entries.slice(0, 8)

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP9"
        title="Industry packs"
        titleAccent="are live"
        summary="Industry packs are now expressed through a trusted marketplace, protocol conformance, and sovereign-data policy view. The pack surface is real, queryable, and linked to the runtime."
        primaryHref="/v8/commercialization"
        primaryLabel="Open commercialization"
        secondaryHref="/v8/digital-twin"
        secondaryLabel="Open digital twin"
        metrics={[
          { label: 'Entries', value: String(marketplace.total), hint: `${marketplace.certified} certified` },
          { label: 'Protocols', value: String(protocolLab.total), hint: `${protocolLab.passed} verified` },
          { label: 'Policies', value: String(sovereignData.total), hint: `${sovereignData.exportBlocked} blocked exports` },
        ]}
        sideTitle="Pack layers"
        sideItems={[
          'Trusted marketplace tracks signed and certified entries.',
          'Protocol lab adds conformance evidence.',
          'Sovereign data policy keeps pack delivery within guardrails.',
        ]}
        sideStats={[
          { label: 'Marketplace', value: '/api/v7/trusted-marketplace', hint: 'signed / certified / revoked' },
          { label: 'Lab', value: '/api/v7/protocol-lab', hint: 'protocol conformance' },
          { label: 'Policy', value: '/api/v7/sovereign-data', hint: 'residency and retention' },
        ]}
      />

      <V8SectionPanel kicker="Catalog" title="Trusted marketplace" summary="Packs are grounded in the live catalog and certification state.">
        <PackOpsPanel />
        <div className="mt-4" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packs.map((entry) => (
            <Card key={entry.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{entry.packageName}</CardTitle>
                    <CardDescription className="text-slate-300">{entry.notes ?? 'Marketplace entry'}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {entry.certificationStatus}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-slate-300">
                <div>Signed: {entry.isSigned ? 'yes' : 'no'}</div>
                <div>Certified: {entry.isCertified ? 'yes' : 'no'}</div>
                <div>Revoked: {entry.isRevoked ? 'yes' : 'no'}</div>
                <div>Digest: {entry.artifactDigest ?? 'n/a'}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-2">
        <V8SectionPanel kicker="Evidence" title="Certification layers" summary="Protocol conformance and policy shape the pack definition.">
          <div className="grid gap-4 md:grid-cols-2">
            {protocolLab.experiments.slice(0, 4).map((experiment) => (
              <div key={experiment.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{experiment.protocolFamily}</div>
                <div className="mt-1 text-base font-semibold text-white">{experiment.experimentName}</div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{experiment.runtimeHint}</p>
              </div>
            ))}
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Policy" title="Sovereign data check" summary="Pack export only makes sense when residency and deletion boundaries are visible.">
          <div className="grid gap-4 md:grid-cols-2">
            {sovereignData.policies.slice(0, 4).map((policy) => (
              <div key={policy.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{policy.residencyLabel}</div>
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
      </div>
    </V8Shell>
  )
}
