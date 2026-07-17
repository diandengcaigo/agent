import Link from 'next/link'
import { headers } from 'next/headers'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { IndustryPackActions } from './industry-pack-actions'
import { listIndustryPackCatalogView, validateIndustryPackInstallation } from '@/server/v8/industry-packs'

export const dynamic = 'force-dynamic'

export default async function V8IndustryPacksPage({
  searchParams,
}: {
  searchParams?: Promise<{ orgId?: string; role?: string }>
}) {
  const query = (await searchParams) ?? {}
  const headerList = await headers()
  const organizationId = query.orgId ?? headerList.get('x-org-id') ?? 'local-user'
  const role = query.role ?? headerList.get('x-org-role') ?? 'member'
  const featureFlags = getV8FeatureFlags()
  const normalizedRole = role as 'viewer' | 'member' | 'admin' | 'owner'
  const view = await listIndustryPackCatalogView({ organizationId, role: normalizedRole })
  const pack = view.catalog[0]!
  const installation = view.installations[0] ?? null
  const validation = validateIndustryPackInstallation({
    organizationId,
    role: normalizedRole,
    slug: pack.slug,
  })

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP9"
        title="Industry packs"
        titleAccent="first POC"
        summary="Built-in packs are versioned, installable, activatable, and reversible. The first POC keeps the catalog trusted-only, org-scoped, and default-off, with no marketplace or external import surface."
        primaryHref={pack.templateRoute}
        primaryLabel="Create project from pack"
        secondaryHref={`/v8/industry-packs/${pack.slug}`}
        secondaryLabel="Open pack detail"
        metrics={[
          { label: 'Catalog', value: String(view.catalog.length), hint: 'built-in packs only' },
          { label: 'Installed', value: String(view.installations.filter((item) => item.isInstalled).length), hint: organizationId },
          { label: 'Active', value: String(view.installations.filter((item) => item.isActive).length), hint: 'reversible installs' },
        ]}
        sideTitle="Governance"
        sideItems={[
          'Manifest, checksum, compatibility, and permission checks run before install.',
          'Lineage captures manifest hash, component refs, source refs, and evidence refs.',
          'External import stays off for the first POC.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v8/industry-packs', hint: 'canonical surface' },
          { label: 'Mode', value: featureFlags.industryPacksEnabled ? 'enabled' : 'gated', hint: 'default-off' },
          { label: 'Scope', value: 'built-in only', hint: 'org-safe' },
        ]}
      />

      {!featureFlags.industryPacksEnabled ? (
        <V8SectionPanel kicker="Gate" title="Industry packs route is locked" summary="This POC is present in the codebase, but the runtime keeps it behind a default-off feature gate until the operator turns it on explicitly.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Built-in pack surface disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The catalog exists, but install and activation controls stay hidden while the feature flag is off.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ['v8.industryPacks.enabled', featureFlags.industryPacksEnabled],
                  ['v8.industryPacks.installation', featureFlags.industryPacksInstallation],
                  ['v8.industryPacks.upgrade', featureFlags.industryPacksUpgrade],
                  ['v8.industryPacks.externalImport', featureFlags.industryPacksExternalImport],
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
        <V8SectionPanel kicker="Catalog" title="Built-in industry pack" summary="The first POC ships with one trusted pack that composes templates, skills, approvals, compliance, and release evidence.">
          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-xl">{pack.name}</CardTitle>
                    <CardDescription className="text-slate-300">{pack.description}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {pack.latestVersion}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 text-xs uppercase tracking-[0.18em] text-slate-300">
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {pack.installMode}
                  </Badge>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {pack.industry}
                  </Badge>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {installation?.installation.status ?? 'not installed'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-slate-300">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Stat label="Manifest hash" value={pack.manifestHash.slice(0, 16)} />
                  <Stat label="Checksum" value={pack.checksum.slice(0, 16)} />
                  <Stat label="Publisher" value={pack.publisher} />
                  <Stat label="Target template" value={pack.recommendedProjectName} />
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Installation plan</div>
                  <p className="mt-2 leading-6 text-slate-300">{pack.installPlan}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Out of scope</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {pack.outOfScope.map((item) => (
                      <Badge key={item} variant="outline" className="border-white/10 text-slate-200">
                        {item}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-3">
                <CardTitle className="text-xl">Validation and lineage</CardTitle>
                <CardDescription className="text-slate-300">
                  Validation runs before install, and lineage stays attached to every installation record.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm text-slate-300">
                <div className="grid gap-3">
                  {validation.checks.map((check) => (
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
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Evidence refs</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {pack.evidenceRefs.map((ref) => (
                      <Badge key={ref} variant="outline" className="border-white/10 text-slate-200">
                        {ref}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Project creation</div>
                  <p className="mt-2 leading-6 text-slate-300">
                    Installing the pack keeps the software delivery template available for a controlled project seed.
                  </p>
                  <Link
                    href={pack.templateRoute}
                    className="mt-3 inline-flex rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:border-sky-300/30 hover:bg-white/15"
                  >
                    Open template seed
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </V8SectionPanel>
      )}

      {featureFlags.industryPacksEnabled ? (
        <V8SectionPanel kicker="Operations" title="Install / activate / rollback" summary="The first POC keeps actions reversible and org-scoped, with explicit human confirmation for each mutation.">
          <IndustryPackActions
            organizationId={organizationId}
            role={role}
            pack={pack}
            installation={installation}
            initialValidation={validation}
            canMutate={featureFlags.industryPacksInstallation}
          />
        </V8SectionPanel>
      ) : null}
    </V8Shell>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-sm text-white">{value}</div>
    </div>
  )
}
