import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { getV8FeatureFlags } from '@/config/v8-features'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import {
  buildCompliancePreview,
  COMPLIANCE_POLICY_PACK_ID,
  getCompliancePolicyPack,
  getComplianceRun,
  listCompliancePolicyPacks,
} from '@/server/v8/compliance'

export const dynamic = 'force-dynamic'

type ComplianceSearchParams = {
  orgId?: string
  projectId?: string
  packId?: string
  runId?: string
  role?: string
}

export default async function V8CompliancePage({
  searchParams,
}: {
  searchParams?: Promise<ComplianceSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const featureFlags = getV8FeatureFlags()
  const projects = await listProjectWorkspaceItems()
  const organizations = Array.from(new Set(projects.map((item) => item.project.ownerId)))
  const selectedOrgId = params.orgId?.trim() || organizations[0] || projects[0]?.project.ownerId || 'local-user'
  const scopedProjects = projects.filter((item) => item.project.ownerId === selectedOrgId)
  const selectedProjectId = params.projectId?.trim() || scopedProjects[0]?.project.id || projects[0]?.project.id || ''
  const selectedProject = projects.find((item) => item.project.id === selectedProjectId) ?? scopedProjects[0] ?? projects[0] ?? null
  const packId = params.packId?.trim() || COMPLIANCE_POLICY_PACK_ID
  const policyPacks = listCompliancePolicyPacks()
  const policyPack = getCompliancePolicyPack(packId) ?? policyPacks[0]!
  const role = normalizeRole(params.role)
  const storedRun = params.runId?.trim() ? await getComplianceRun(params.runId.trim(), selectedOrgId) : null
  const preview = featureFlags.complianceEnabled
    ? await buildCompliancePreview({
        organizationId: selectedOrgId,
        projectId: selectedProject?.project.id ?? null,
        policyPackId: policyPack.id,
        createdBy: 'local-user',
      })
    : null
  const activeView = storedRun ?? preview

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP6"
        title="Continuous compliance"
        titleAccent="first POC"
        summary="The release-readiness POC binds a fixed policy pack to a selected org or project, collects deterministic evidence, and produces a replayable PASS / FAIL / WARN result with a downloadable evidence package."
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/v8/capabilities"
        secondaryLabel="Open work package atlas"
        metrics={[
          { label: 'Policy pack', value: policyPack.version, hint: policyPack.name },
          { label: 'Controls', value: String(policyPack.controls.length), hint: 'release readiness checks' },
          { label: 'Feature', value: featureFlags.complianceEnabled ? 'on' : 'off', hint: 'default-off gate' },
        ]}
        sideTitle="POC contract"
        sideItems={[
          'Policy evaluation is deterministic.',
          'Replay reuses the same snapshot and rule version.',
          'Evidence packages stay org-scoped.',
        ]}
        sideStats={[
          { label: 'Org', value: selectedOrgId, hint: 'selected scope' },
          { label: 'Role', value: role, hint: 'read-only by default' },
          { label: 'Mode', value: activeView ? activeView.conclusion : 'locked', hint: 'preview or stored run' },
        ]}
      />

      <V8SectionPanel kicker="Selectors" title="Scope and policy inputs" summary="Choose the organization, project, and fixed policy pack that the compliance run should evaluate.">
        <form className="grid gap-4 rounded-[1.5rem] border border-white/10 bg-white/5 p-5 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end" method="get">
          <Field label="Organization" name="orgId" defaultValue={selectedOrgId} options={organizations.map((orgId) => ({ value: orgId, label: orgId }))} />
          <Field
            label="Project"
            name="projectId"
            defaultValue={selectedProject?.project.id ?? ''}
            options={scopedProjects.map((project) => ({ value: project.project.id, label: project.project.name }))}
          />
          <Field
            label="Policy pack"
            name="packId"
            defaultValue={policyPack.id}
            options={policyPacks.map((pack) => ({ value: pack.id, label: `${pack.name} · ${pack.version}` }))}
          />
          <Field
            label="Role"
            name="role"
            defaultValue={role}
            options={['viewer', 'member', 'admin', 'owner'].map((value) => ({ value, label: value }))}
          />
          <button type="submit" className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
            Preview
          </button>
        </form>
      </V8SectionPanel>

      {!featureFlags.complianceEnabled ? (
        <V8SectionPanel kicker="Gate" title="Compliance route is locked" summary="The First POC stays hidden unless the compliance feature flag is explicitly enabled.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Compliance capability disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The page remains visible for operator reference, but the active compliance preview and APIs are only available when the feature flag is turned on.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ['v8.compliance.enabled', featureFlags.complianceEnabled],
                  ['v8.compliance.replay', featureFlags.complianceReplay],
                  ['v8.compliance.evidencePackage', featureFlags.complianceEvidencePackage],
                  ['v8.compliance.policyAuthoring', featureFlags.compliancePolicyAuthoring],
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
      ) : null}

      {featureFlags.complianceEnabled && activeView ? (
        <>
          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel kicker="Run" title="Deterministic result" summary="The selected snapshot, policy pack, and evidence chain produce a stable result.">
              <div className="grid gap-3 sm:grid-cols-2">
                <MiniStat label="Conclusion" value={activeView.conclusion} detail={storedRun ? `Stored run ${storedRun.id}` : 'Live preview'} />
                <MiniStat label="Findings" value={String(activeView.findings.length)} detail={`${countFindings(activeView.findings)} active controls`} />
                <MiniStat label="Evidence" value={String(activeView.evidence.length)} detail="org-scoped sources" />
                <MiniStat label="Package hash" value={activeView.package.packageHash.slice(0, 12)} detail="downloadable bundle" />
              </div>

              <div className="mt-5 space-y-3">
                <InfoRow label="Policy pack" value={`${activeView.policyPack.name} · ${activeView.policyPack.version}`} />
                <InfoRow label="Organization" value={activeView.snapshot.organizationId} />
                <InfoRow label="Project" value={activeView.snapshot.projectName} />
                <InfoRow label="Run id" value={activeView.package.manifest.runId} />
                <InfoRow label="Input hash" value={activeView.lineage.inputSnapshotHash.slice(0, 16)} />
                <InfoRow label="Result hash" value={activeView.lineage.resultHash.slice(0, 16)} />
              </div>
            </V8SectionPanel>

            <V8SectionPanel kicker="Controls" title="Release readiness findings" summary="Each control is evaluated in a fixed order and grounded in a specific evidence source.">
              <div className="grid gap-3">
                {activeView.findings.map((finding, index) => (
                  <div key={finding.controlCode} className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                          {String(index + 1).padStart(2, '0')} · {finding.controlCode}
                        </div>
                        <div className="mt-1 text-base font-semibold text-white">{finding.title}</div>
                      </div>
                      <Badge className={findingBadgeClass(finding.result)} variant="outline">
                        {finding.result}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-300">{finding.message}</p>
                    <div className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                      Evidence: {finding.evidenceRefs.join(', ') || 'none'}
                    </div>
                    {finding.remediationHint ? (
                      <p className="mt-2 text-sm leading-6 text-amber-200">{finding.remediationHint}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </V8SectionPanel>
          </div>

          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel kicker="Package" title="Evidence package" summary="The package is downloadable JSON with checksums, lineage, and release evidence references.">
              <div className="grid gap-3">
                <InfoRow label="Manifest" value={activeView.package.manifest.packageVersion} />
                <InfoRow label="Overall" value={activeView.package.manifest.overallConclusion} />
                <InfoRow label="Control summary" value={`P:${activeView.package.manifest.controlSummary.pass} F:${activeView.package.manifest.controlSummary.fail} W:${activeView.package.manifest.controlSummary.warn}`} />
                <InfoRow label="Accepted exclusions" value={String(activeView.package.manifest.acceptedExclusions.length)} />
              </div>

              {storedRun ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Link href={`/api/v8/compliance/runs/${storedRun.id}/package`} className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
                    Download evidence package
                  </Link>
                  <Link href={`/api/v8/compliance/runs/${storedRun.id}/findings`} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10">
                    Open findings JSON
                  </Link>
                </div>
              ) : (
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  This is a live preview. Persist the run through <code>POST /api/v8/compliance/runs</code> to enable package download and replay history.
                </p>
              )}

              <div className="mt-4 space-y-2">
                {Object.entries(activeView.package.manifest.fileChecksums).map(([name, checksum]) => (
                  <InfoRow key={name} label={name} value={checksum.slice(0, 12)} />
                ))}
              </div>
            </V8SectionPanel>

            <V8SectionPanel kicker="Lineage" title="Replay chain" summary="Replay reuses the same snapshot and policy checksum, then compares stable hashes.">
              <div className="grid gap-3">
                <InfoRow label="Policy checksum" value={activeView.lineage.policyChecksum.slice(0, 16)} />
                <InfoRow label="Evaluation order" value={activeView.lineage.evaluationOrder.join(' → ')} />
                <InfoRow label="Replay of" value={activeView.lineage.replayOf ?? 'none'} />
                <InfoRow label="Captured at" value={activeView.lineage.capturedAt} />
              </div>

              {storedRun ? (
                <div className="mt-4 space-y-3">
                  <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                    <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Replays</div>
                    <div className="mt-3 space-y-3">
                      {storedRun.replays.length > 0 ? storedRun.replays.map((replay) => (
                        <div key={replay.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-200">
                          <div className="flex items-center justify-between gap-4">
                            <span>{replay.note}</span>
                            <Badge variant="outline" className={replay.matches ? 'border-emerald-400/25 text-emerald-200' : 'border-amber-400/25 text-amber-200'}>
                              {replay.matches ? 'MATCH' : 'DIFF'}
                            </Badge>
                          </div>
                          <div className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-400">
                            {replay.inputSnapshotHash.slice(0, 12)} · {replay.resultHash.slice(0, 12)}
                          </div>
                        </div>
                      )) : (
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-slate-300">
                          No replay has been recorded yet. Use <code>POST /api/v8/compliance/runs/{storedRun.id}/replay</code> to record one.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  The current view is a live preview. Create a stored run through <code>POST /api/v8/compliance/runs</code> to persist lineage and replay history.
                </p>
              )}
            </V8SectionPanel>
          </div>

          <V8SectionPanel kicker="Evidence" title="Captured sources" summary="The compliance engine reads only org-scoped docs, repo state, and release evidence.">
            <div className="grid gap-3 lg:grid-cols-2">
              {activeView.evidence.map((item) => (
                <div key={item.id} className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.evidenceType}</div>
                      <div className="mt-1 text-base font-semibold text-white">{item.sourceId}</div>
                    </div>
                    <Badge variant="outline" className="border-white/15 text-slate-200">
                      {item.sourceType}
                    </Badge>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{item.content.slice(0, 240)}</p>
                  <div className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">
                    {item.contentHash.slice(0, 16)}
                  </div>
                </div>
              ))}
            </div>
          </V8SectionPanel>

          <V8SectionPanel kicker="API" title="Endpoint surface" summary="These endpoints expose the policy packs, runs, findings, lineage, packages, and replay history.">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {(storedRun
                ? [
                    ['/api/v8/compliance/policy-packs', 'Policy packs'],
                    ['/api/v8/compliance/runs', 'Runs'],
                    [`/api/v8/compliance/runs/${storedRun.id}`, 'Run detail'],
                    [`/api/v8/compliance/runs/${storedRun.id}/findings`, 'Findings'],
                    [`/api/v8/compliance/runs/${storedRun.id}/lineage`, 'Lineage'],
                    [`/api/v8/compliance/runs/${storedRun.id}/package`, 'Evidence package'],
                    [`/api/v8/compliance/runs/${storedRun.id}/replay`, 'Replay'],
                  ]
                  : [
                    ['/api/v8/compliance/policy-packs', 'Policy packs'],
                    ['/api/v8/compliance/runs', 'Runs'],
                    ['/api/v8/compliance/runs', 'Run list'],
                  ]
              ).map(([href, label]) => (
                <Link key={href} href={href} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                  {label}
                </Link>
              ))}
            </div>
          </V8SectionPanel>

          <V8SectionPanel kicker="Flags" title="Feature flags" summary="All compliance flags remain default-off unless the operator turns them on explicitly.">
            <div className="grid gap-3 md:grid-cols-4">
              {[
                ['v8.compliance.enabled', featureFlags.complianceEnabled],
                ['v8.compliance.replay', featureFlags.complianceReplay],
                ['v8.compliance.evidencePackage', featureFlags.complianceEvidencePackage],
                ['v8.compliance.policyAuthoring', featureFlags.compliancePolicyAuthoring],
              ].map(([label, enabled]) => (
                <div key={label as string} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                  <div className="mt-2 text-lg font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                </div>
              ))}
            </div>
          </V8SectionPanel>
        </>
      ) : null}
    </V8Shell>
  )
}

function normalizeRole(value?: string): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') {
    return value
  }
  return 'member'
}

function findingBadgeClass(result: 'PASS' | 'FAIL' | 'WARN' | 'NOT_APPLICABLE') {
  if (result === 'PASS') return 'border-emerald-400/25 text-emerald-200'
  if (result === 'FAIL') return 'border-rose-400/25 text-rose-200'
  if (result === 'WARN') return 'border-amber-400/25 text-amber-200'
  return 'border-white/15 text-slate-200'
}

function countFindings(findings: Array<{ result: string }>) {
  return findings.filter((finding) => finding.result !== 'NOT_APPLICABLE').length
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[1rem] border border-white/10 bg-black/20 px-4 py-3">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="text-sm font-medium text-white">{value}</div>
    </div>
  )
}

function MiniStat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
      <div className="mt-1 text-sm text-slate-300">{detail}</div>
    </div>
  )
}

function Field({
  label,
  name,
  defaultValue,
  options,
}: {
  label: string
  name: string
  defaultValue: string
  options?: Array<{ value: string; label: string }>
}) {
  return (
    <label className="grid gap-2 text-sm text-slate-200">
      <span className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</span>
      {options && options.length > 0 ? (
        <select
          name={name}
          defaultValue={defaultValue}
          className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-300/40"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          name={name}
          defaultValue={defaultValue}
          className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-300/40"
        />
      )}
    </label>
  )
}
