import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { buildMemorySnapshot } from '@/server/v8/memory'

export const dynamic = 'force-dynamic'

export default async function V8MemoryPage({
  searchParams,
}: {
  searchParams?: Promise<{ orgId?: string; q?: string; role?: string }>
}) {
  const params = (await searchParams) ?? {}
  const projects = await listProjectWorkspaceItems()
  const organizationId = params.orgId?.trim() || projects[0]?.project.ownerId || 'local-user'
  const role = normalizeRole(params.role)
  const query = params.q?.trim() ?? ''
  const snapshot = buildMemorySnapshot(organizationId, role, query, projects.filter((project) => project.project.ownerId === organizationId))
  const primaryRecord = snapshot.searchResults[0] ?? snapshot.records[0] ?? null

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP4"
        title="Organizational memory"
        titleAccent="first POC"
        summary="This POC stores project decision memories and execution experience with org-level isolation, version lineage, and controlled retrieval. Search filters by organization and role before ranking so cross-org content cannot leak through recall."
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/management"
        secondaryLabel="Open governance controls"
        metrics={[
          { label: 'Memories', value: String(snapshot.totalMemories), hint: 'org-scoped records' },
          { label: 'Active', value: String(snapshot.activeMemories), hint: 'visible now' },
          { label: 'Seeded', value: String(snapshot.seededFromProjects), hint: 'from live projects' },
        ]}
        sideTitle="Guardrails"
        sideItems={[
          'Org filtering happens before memory ranking.',
          'Revision creates a new lineage step.',
          'Deletion is soft and audit-backed.',
        ]}
        sideStats={[
          { label: 'Org', value: snapshot.organizationId, hint: 'current scope' },
          { label: 'Role', value: role, hint: 'visibility gate' },
          { label: 'Mode', value: 'controlled', hint: 'default-off POC' },
        ]}
      />

      <V8SectionPanel kicker="Search" title="Org-scoped retrieval" summary="Filter by org, role, and query to exercise the POC retrieval boundary.">
        <form className="grid gap-3 rounded-[1.5rem] border border-white/10 bg-white/5 p-5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end" method="get">
          <Field label="Organization" name="orgId" defaultValue={snapshot.organizationId} />
          <Field label="Role" name="role" defaultValue={role} />
          <Field label="Query" name="q" defaultValue={query} placeholder="decision, rollback, lesson..." />
          <button type="submit" className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
            Search
          </button>
        </form>
      </V8SectionPanel>

      <V8SectionPanel kicker="Evidence" title="Memory records" summary="Records show type, source, version, sensitivity, and access policy.">
        <div className="grid gap-4 lg:grid-cols-2">
          {snapshot.records.map((record) => (
            <Card key={record.id} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{record.memoryType}</div>
                    <CardTitle className="mt-1 text-lg">{record.title}</CardTitle>
                    <CardDescription className="text-slate-300">{record.content}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {record.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-200">
                <div className="grid grid-cols-2 gap-2">
                  <MiniStat label="Version" value={`v${record.version}`} />
                  <MiniStat label="Sensitivity" value={record.sensitivity} />
                  <MiniStat label="Source" value={record.sourceType} />
                  <MiniStat label="Visibility" value={record.accessPolicy.visibility} />
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300">
                  Evidence: {record.sourceEvidenceRefs.join(', ')}
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300">
                  Entities: {record.entityRefs.map((entity) => `${entity.entityType}:${entity.entityId}`).join(', ') || 'none'}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Lineage" title="Version and transformation history" summary="Each revise or conflict step is preserved in lineage.">
        {primaryRecord ? (
          <div className="grid gap-4 xl:grid-cols-[1fr_0.95fr]">
            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader>
                <CardTitle className="text-lg">{primaryRecord.title}</CardTitle>
                <CardDescription className="text-slate-300">
                  Memory {primaryRecord.id} · current version {primaryRecord.version}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-200">
                {primaryRecord.lineage.map((entry, index) => (
                  <div key={`${entry.createdAt}-${index}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="font-medium text-white">Step {index + 1}</div>
                      <Badge variant="outline" className="border-white/15 text-slate-200">
                        {entry.parentVersionId ?? 'root'}
                      </Badge>
                    </div>
                    <p className="mt-2 text-slate-300">{entry.transformation}</p>
                    <div className="mt-2 text-xs text-slate-400">Evidence: {entry.sourceRefs.join(', ') || 'none'}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader>
                <CardTitle className="text-lg">P0 POC contract</CardTitle>
                <CardDescription className="text-slate-300">
                  Reads stay inside org scope and writes stay versioned. This is the first controlled loop, not a full knowledge base.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-200">
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">GET /api/v8/memory</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">POST /api/v8/memory</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">POST /api/v8/memory/search</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">POST /api/v8/memory/:id/revise</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">POST /api/v8/memory/:id/resolve-conflict</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">GET /api/v8/memory/:id/lineage</div>
                <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">DELETE /api/v8/memory/:id</div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 text-slate-300">No memory records found for this organization.</div>
        )}
      </V8SectionPanel>

      <V8SectionPanel kicker="Controls" title="Feature flags" summary="The POC stays off by default and only becomes active when explicitly enabled.">
        <div className="grid gap-3 md:grid-cols-4">
          {[
            ['v8.memory.enabled', 'OFF'],
            ['v8.memory.semanticSearch', 'OFF'],
            ['v8.memory.lineage', 'OFF'],
            ['v8.memory.mcp', 'OFF'],
          ].map(([key, value]) => (
            <div key={key} className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">{key}</div>
              <div className="mt-2 text-lg font-semibold text-white">{value}</div>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Links" title="Related surfaces" summary="The memory fabric sits alongside the rest of the V8 runtime spine.">
        <div className="flex flex-wrap gap-3">
          <Link href="/v8/improvements" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Controlled self-improvement
          </Link>
          <Link href="/v8/portfolio" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Goal to portfolio
          </Link>
          <Link href="/projects" className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-white/10">
            Project workspace
          </Link>
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

function normalizeRole(value?: string): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') {
    return value
  }
  return 'member'
}

function Field({
  label,
  name,
  defaultValue,
  placeholder,
}: {
  label: string
  name: string
  defaultValue: string
  placeholder?: string
}) {
  return (
    <label className="space-y-2 text-sm text-slate-200">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <input
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-300/30"
      />
    </label>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className="mt-1 text-base font-semibold text-white">{value}</div>
    </div>
  )
}
