import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { getCommercializationView } from '@/server/v8/commercialization'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { CommercializationOpsPanel } from '../v8-write-panels'

export const dynamic = 'force-dynamic'

type CommercializationSearchParams = {
  orgId?: string
  projectId?: string
  role?: string
}

export default async function V8CommercializationPage({
  searchParams,
}: {
  searchParams?: Promise<CommercializationSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const featureFlags = getV8FeatureFlags()
  const projects = await listProjectWorkspaceItems()
  const organizations = Array.from(new Set(projects.map((item) => item.project.ownerId)))
  const selectedOrgId = params.orgId?.trim() || organizations[0] || projects[0]?.project.ownerId || 'local-user'
  const scopedProjects = projects.filter((item) => item.project.ownerId === selectedOrgId)
  const selectedProjectId = params.projectId?.trim() || scopedProjects[0]?.project.id || projects[0]?.project.id || ''
  const selectedProject =
    projects.find((item) => item.project.id === selectedProjectId) ??
    scopedProjects[0] ??
    projects[0] ??
    (selectedProjectId
      ? {
          project: {
            id: selectedProjectId,
            ownerId: selectedOrgId,
            name: selectedProjectId,
          },
        }
      : null)
  const role = normalizeRole(params.role)

  const commercialization =
    featureFlags.commercializationEnabled && selectedProject?.project.id
      ? await getCommercializationView({
          organizationId: selectedOrgId,
          projectId: selectedProject.project.id,
          role,
        })
      : null

  const settlements = commercialization?.settlements ?? []
  const costs = commercialization?.costs ?? {
    success: true,
    summary: {
      totalCostMicros: 0,
      totalCostDisplay: '$0.000000',
      totalTokensInput: 0,
      totalTokensOutput: 0,
      totalTokens: 0,
      recordCount: 0,
    },
    costs: [],
  }
  const budgets = commercialization?.budgets ?? { success: true, total: 0, budgets: [] }
  const lineageEntries = commercialization?.lineage.slice(0, 6) ?? []

  const settlementSummaries = settlements.map((settlement) => ({
    id: settlement.id,
    partnerName: settlement.partnerName,
    status: settlement.status,
    meshRouteId: settlement.meshRouteId,
  }))
  const budgetSummaries = budgets.budgets.map((budget) => ({
    id: budget.id,
    projectId: budget.projectId,
    name: budget.name,
    period: budget.period,
  }))
  const summary = commercialization?.summary ?? summarizeCommercialization(settlements, costs.summary.totalCostMicros, budgets.budgets)

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP10"
        title="Commercialization"
        titleAccent="first POC"
        summary="Commercialization binds settlement, cost, and budget evidence to a scoped org and project so commercial operations can be queried, updated, and audited from one runtime surface."
        primaryHref="/v8/docs/customer-ready-pack"
        primaryLabel="Open customer pack"
        secondaryHref="/v8/docs/signed-package-archive"
        secondaryLabel="Open signed archive"
        metrics={[
          { label: 'Settlements', value: String(summary.settlementCount), hint: `${summary.issuedSettlementCount} issued` },
          { label: 'Costs', value: String(costs.summary.recordCount), hint: costs.summary.totalCostDisplay },
          { label: 'Budgets', value: String(budgets.total), hint: formatMicros(summary.totalBudgetRemainingMicros) + ' remaining' },
        ]}
        sideTitle="Commercial scope"
        sideItems={[
          `Org: ${selectedOrgId}`,
          `Project: ${selectedProject?.project.id || 'none'}`,
          `Role: ${role}`,
        ]}
        sideStats={[
          { label: 'Route', value: '/v8/commercialization', hint: 'commercial lane' },
          { label: 'Feature', value: featureFlags.commercializationEnabled ? 'on' : 'off', hint: 'default-off gate' },
          { label: 'Mode', value: commercialization ? 'composed' : 'locked', hint: 'org-scoped read model' },
        ]}
      />

      <V8SectionPanel
        kicker="Selectors"
        title="Scope and commercial inputs"
        summary="Choose the organization, project, and role that should drive settlement, cost, and budget evidence."
      >
        <form className="grid gap-4 rounded-[1.5rem] border border-white/10 bg-white/5 p-5 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end" method="get">
          <Field label="Organization" name="orgId" defaultValue={selectedOrgId} options={organizations.map((orgId) => ({ value: orgId, label: orgId }))} />
          <Field
            label="Project"
            name="projectId"
            defaultValue={selectedProject?.project.id ?? ''}
            options={scopedProjects.map((project) => ({ value: project.project.id, label: project.project.name }))}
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

      {!featureFlags.commercializationEnabled ? (
        <V8SectionPanel
          kicker="Gate"
          title="Commercialization route is locked"
          summary="The First POC remains hidden until the commercialization feature flag is explicitly enabled."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Commercialization capability disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                This page stays visible for operators, but the live commercialization view and write APIs only open when the feature flag is turned on.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ['v8.commercialization.enabled', featureFlags.commercializationEnabled],
                  ['v8.commercialization.writes', featureFlags.commercializationWrites],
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
            kicker="Actions"
            title="Commercial operations"
            summary="Settlement and budget records can be created and updated from this page, while the scoped write API captures evidence and lineage."
          >
            <CommercializationOpsPanel
              settlements={settlementSummaries}
              budgets={budgetSummaries}
              organizationId={selectedOrgId}
              projectId={selectedProject?.project.id ?? ''}
              role={role}
              commercializationApiBase="/api/v8/commercialization"
              writesEnabled={featureFlags.commercializationWrites}
            />
          </V8SectionPanel>

          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel
              kicker="Usage"
              title="Settlement ledger"
              summary="Partner usage is tied to a durable ledger that can be queried from the scoped runtime."
            >
              <div className="grid gap-4 md:grid-cols-2">
                {settlements.map((settlement) => (
                  <Card key={settlement.id} className="border-white/10 bg-white/5 text-slate-50">
                    <CardHeader className="space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <CardTitle className="text-base">{settlement.partnerName}</CardTitle>
                          <CardDescription className="text-slate-300">{settlement.meshRouteId ?? 'unlinked route'}</CardDescription>
                        </div>
                        <Badge variant="outline" className="border-white/15 text-slate-200">
                          {settlement.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm text-slate-300">
                      <div>Usage units: {settlement.usageUnits}</div>
                      <div>
                        Amount: {(settlement.amountMicros / 1_000_000).toFixed(6)} {settlement.currency}
                      </div>
                      <div>Updated: {new Date(settlement.updatedAt).toLocaleString()}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </V8SectionPanel>

            <V8SectionPanel
              kicker="Finance"
              title="Cost, budget, and lineage"
              summary="Commercialization keeps cost transparency, budget control, and evidence lineage in the same operator surface."
            >
              <div className="grid gap-4">
                {budgets.budgets.slice(0, 4).map((budget) => (
                  <div key={budget.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs uppercase tracking-[0.24em] text-slate-400">{budget.period}</div>
                        <div className="mt-1 text-base font-semibold text-white">{budget.name}</div>
                      </div>
                      <Badge variant="outline" className="border-white/15 text-slate-200">
                        {budget.enabled ? 'enabled' : 'disabled'}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-300">
                      Limit {budget.limitDisplay} · used {budget.usedDisplay} · {budget.usagePercent.toFixed(2)}%
                    </p>
                  </div>
                ))}

                <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Cost summary</div>
                  <p className="mt-3 text-sm leading-6 text-slate-300">
                    {costs.summary.totalCostDisplay} across {costs.summary.recordCount} records and {costs.summary.totalTokens.toLocaleString('en-US')} tokens.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/api/v8/commercialization?orgId=${encodeURIComponent(selectedOrgId)}&projectId=${encodeURIComponent(selectedProject?.project.id ?? '')}&role=${encodeURIComponent(role)}`}
                      className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
                    >
                      View commercialization API
                    </Link>
                    <Link
                      href={`/api/v8/commercialization/settlements?orgId=${encodeURIComponent(selectedOrgId)}&projectId=${encodeURIComponent(selectedProject?.project.id ?? '')}&role=${encodeURIComponent(role)}`}
                      className="rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
                    >
                      View settlement API
                    </Link>
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Lineage</div>
                  <div className="mt-3 grid gap-2">
                    {lineageEntries.map((entry) => (
                      <div key={entry.id} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-300">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium text-white">{entry.label}</span>
                          <Badge variant="outline" className="border-white/15 text-slate-200">
                            {entry.kind}
                          </Badge>
                        </div>
                        <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-400">{entry.detail}</p>
                      </div>
                    ))}
                    {!lineageEntries.length ? <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 px-4 py-5 text-sm text-slate-300">No lineage entries are available yet.</div> : null}
                  </div>
                </div>
              </div>
            </V8SectionPanel>
          </div>
        </>
      )}
    </V8Shell>
  )
}

function normalizeRole(value?: string): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') {
    return value
  }
  return 'member'
}

function summarizeCommercialization(
  settlements: Array<{ status: string }>,
  totalCostMicros: number,
  budgets: Array<{ limitDisplay: string; usedDisplay: string }>,
) {
  const totalBudgetLimitMicros = budgets.reduce((sum, budget) => sum + parseBudgetMicros(budget.limitDisplay), 0)
  const totalBudgetUsedMicros = budgets.reduce((sum, budget) => sum + parseBudgetMicros(budget.usedDisplay), 0)
  return {
    settlementCount: settlements.length,
    issuedSettlementCount: settlements.filter((settlement) => settlement.status === 'issued').length,
    totalCostMicros,
    totalBudgetLimitMicros,
    totalBudgetUsedMicros,
    totalBudgetRemainingMicros: Math.max(0, totalBudgetLimitMicros - totalBudgetUsedMicros),
    totalBudgetUsagePercent: totalBudgetLimitMicros > 0 ? (totalBudgetUsedMicros / totalBudgetLimitMicros) * 100 : 0,
  }
}

function parseBudgetMicros(value: string): number {
  const numeric = Number.parseFloat(value.replace(/[^0-9.-]/g, ''))
  return Number.isFinite(numeric) ? Math.round(numeric * 1_000_000) : 0
}

function formatMicros(value: number): string {
  return `$${(value / 1_000_000).toFixed(6)}`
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
