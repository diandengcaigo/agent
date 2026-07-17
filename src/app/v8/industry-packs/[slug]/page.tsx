import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8-ui'
import { IndustryPackActions } from '../industry-pack-actions'
import { getIndustryPack, getIndustryPackInstallation, validateIndustryPackInstallation } from '@/server/v8/industry-packs'

export const dynamic = 'force-dynamic'

export default async function V8IndustryPackDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ orgId?: string; role?: string }>
}) {
  const { slug } = await params
  const query = (await searchParams) ?? {}
  const headerList = await headers()
  const organizationId = query.orgId ?? headerList.get('x-org-id') ?? 'local-user'
  const role = query.role ?? headerList.get('x-org-role') ?? 'member'
  const featureFlags = getV8FeatureFlags()
  const pack = getIndustryPack(slug)
  if (!pack) {
    notFound()
  }

  const installation = await getIndustryPackInstallation(
    organizationId,
    slug,
    role as 'viewer' | 'member' | 'admin' | 'owner',
  )
  const validation = validateIndustryPackInstallation({
    organizationId,
    role: role as 'viewer' | 'member' | 'admin' | 'owner',
    slug,
  })

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP9"
        title={pack.name}
        titleAccent="manifest"
        summary={pack.description}
        primaryHref={pack.templateRoute}
        primaryLabel="Create project from template"
        secondaryHref="/v8/industry-packs"
        secondaryLabel="Back to catalog"
        metrics={[
          { label: 'Version', value: pack.latestVersion, hint: pack.publisher },
          { label: 'Components', value: String(pack.components.length), hint: 'declarative bundle' },
          { label: 'State', value: installation?.installation.status ?? 'not installed', hint: featureFlags.industryPacksEnabled ? 'gated on' : 'gated off' },
        ]}
        sideTitle="Lineage"
        sideItems={[
          `Manifest hash ${pack.manifestHash.slice(0, 16)}`,
          `Checksum ${pack.checksum.slice(0, 16)}`,
          'Evidence stays attached to the installation record.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v8/industry-packs/[slug]', hint: 'detail view' },
          { label: 'Scope', value: 'built-in only', hint: 'no marketplace' },
          { label: 'Org', value: organizationId, hint: 'isolated' },
        ]}
      />

      {featureFlags.industryPacksEnabled ? (
        <V8SectionPanel kicker="Operations" title="Install controls" summary="Validate, install, activate, deactivate, and uninstall all use the same built-in pack record.">
          <IndustryPackActions
            organizationId={organizationId}
            role={role}
            pack={pack}
            installation={installation}
            initialValidation={validation}
            canMutate={featureFlags.industryPacksInstallation}
          />
        </V8SectionPanel>
      ) : (
        <V8SectionPanel kicker="Gate" title="Route is locked" summary="The detail view is present, but the feature flag remains default-off until the operator enables it.">
          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader>
              <CardTitle className="text-xl">Industry pack capability disabled</CardTitle>
              <CardDescription className="text-slate-300">
                The catalog stays hidden behind the runtime feature gate in normal operation.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                ['v8.industryPacks.enabled', featureFlags.industryPacksEnabled],
                ['v8.industryPacks.installation', featureFlags.industryPacksInstallation],
                ['v8.industryPacks.upgrade', featureFlags.industryPacksUpgrade],
                ['v8.industryPacks.externalImport', featureFlags.industryPacksExternalImport],
              ].map(([label, enabled]) => (
                <div key={label as string} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                  <div className="mt-1 text-sm font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                </div>
              ))}
            </CardContent>
          </Card>
        </V8SectionPanel>
      )}

      <div className="grid gap-8 xl:grid-cols-[1.05fr_0.95fr]">
        <V8SectionPanel kicker="Manifest" title="Declared components" summary="The pack only references declarative components and trusted built-in services.">
          <div className="grid gap-4 md:grid-cols-2">
            {pack.components.map((component) => (
              <div key={`${component.type}:${component.sourceId}`} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{component.type}</div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {component.required ? 'required' : 'optional'}
                  </Badge>
                </div>
                <div className="mt-2 text-base font-semibold text-white">{component.sourceId}</div>
                <p className="mt-2 text-sm leading-6 text-slate-300">{component.configuration}</p>
                <div className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                  source {component.sourceVersion}
                </div>
              </div>
            ))}
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Evidence" title="Validation and lineage" summary="The installation carries the evidence chain that explains where the pack came from and how it was checked.">
          <div className="grid gap-3">
            {validation.checks.map((check) => (
              <div key={check.label} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-white">{check.label}</div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {check.result}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-300">{check.message}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Governance matrix</div>
            <div className="mt-2 grid gap-2">
              {validation.governance.compatibility.checks.map((check) => (
                <div key={check.label} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-medium text-white">{check.label}</div>
                    <Badge variant="outline" className="border-white/15 text-slate-200">
                      {check.result}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-6 text-slate-300">{check.message}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs text-slate-400">
              {validation.governance.capabilityFamily} · {validation.governance.sourceType} · {validation.governance.sourceId}@{validation.governance.sourceVersion.slice(0, 12)}
            </div>
            <div className="mt-2 text-xs text-slate-300">
              Permission: {validation.governance.permissionSummary.message}
            </div>
            <div className="mt-2 break-all text-xs text-slate-400">Provenance: {validation.governance.provenanceRef}</div>
            <div className="mt-1 break-all text-xs text-slate-400">Rollback: {validation.governance.rollbackRef}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {validation.governance.sourceRefs.map((ref) => (
                <Badge key={ref} variant="outline" className="border-white/10 text-slate-200">
                  {ref}
                </Badge>
              ))}
            </div>
          </div>
          <div className="mt-4 rounded-[1.5rem] border border-white/10 bg-black/20 p-4 text-sm text-slate-300">
            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Evidence refs</div>
            <div className="mt-3 flex flex-wrap gap-2">
              {pack.evidenceRefs.map((ref) => (
                <Badge key={ref} variant="outline" className="border-white/10 text-slate-200">
                  {ref}
                </Badge>
              ))}
            </div>
            <div className="mt-4">
              <Link href={pack.templateRoute} className="text-sm font-medium text-sky-200 underline-offset-4 hover:underline">
                Open project seed route
              </Link>
            </div>
          </div>
        </V8SectionPanel>
      </div>
    </V8Shell>
  )
}
