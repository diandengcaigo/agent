import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { buildDemoSimulationSnapshot, captureSimulationSnapshot, runSimulation } from '@/server/v8/simulation'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'

export const dynamic = 'force-dynamic'

type SimulationSearchParams = {
  projectId?: string
  taskId?: string
  delayDays?: string
  capacity?: string
  seed?: string
}

export default async function V8SimulationPage({
  searchParams,
}: {
  searchParams?: Promise<SimulationSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const projects = await listProjectWorkspaceItems()
  const selectedProject = resolveProject(projects, params.projectId)
  const ownerId = selectedProject?.project.ownerId ?? projects[0]?.project.ownerId ?? 'local-user'
  const seed = parseNumber(params.seed, 13)
  const snapshot = selectedProject
    ? await captureSimulationSnapshot(ownerId, selectedProject.project.id)
    : buildDemoSimulationSnapshot(ownerId)
  const delayTaskId = resolveTaskId(snapshot.tasks, params.taskId)
  const delayDays = parseNumber(params.delayDays, 3)
  const capacity = parseNumber(params.capacity, snapshot.baseline.capacity)
  const variables = []
  if (delayTaskId) {
    variables.push({ taskId: delayTaskId, delayDays })
  }
  variables.push({ taskId: '__capacity__', delayDays: capacity })
  const result = runSimulation(snapshot, variables, seed)

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP5"
        title="Enterprise digital twin"
        titleAccent="simulation"
        summary="The POC reads a live project snapshot, clones it into a read-only simulation view, applies deterministic scenario variables, and compares the result against the baseline without mutating live state."
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/v8/digital-twin"
        secondaryLabel="Open digital twin surface"
        metrics={[
          { label: 'Project', value: selectedProject?.project.name ?? snapshot.projectName, hint: selectedProject?.project.goal ?? snapshot.projectGoal },
          { label: 'Tasks', value: String(snapshot.taskCount), hint: `${snapshot.dependencies.length} dependencies` },
          { label: 'Seed', value: String(seed), hint: 'deterministic run' },
        ]}
        sideTitle="POC boundary"
        sideItems={[
          'Snapshot is read-only.',
          'Scenario inputs stay inside the clone.',
          'Lineage records snapshot, seed, and result hashes.',
        ]}
        sideStats={[
          { label: 'Org', value: ownerId, hint: 'scope locked' },
          { label: 'Capacity', value: String(result.simulated.capacity), hint: 'simulated only' },
          { label: 'Status', value: result.riskEvents.length > 0 ? 'review' : 'stable', hint: 'prediction-only' },
        ]}
      />

      <V8SectionPanel kicker="Scenario" title="Read-only control surface" summary="Adjust the scenario inputs with GET parameters. Live project state is not mutated.">
        <form className="grid gap-4 rounded-[1.5rem] border border-white/10 bg-white/5 p-5 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto] lg:items-end" method="get">
          <Field label="Project" name="projectId" defaultValue={selectedProject?.project.id ?? snapshot.projectId} options={projects.map((project) => ({ value: project.project.id, label: project.project.name }))} />
          <Field label="Delay task" name="taskId" defaultValue={delayTaskId ?? ''} options={snapshot.tasks.map((task) => ({ value: task.id, label: task.title }))} />
          <Field label="Delay days" name="delayDays" defaultValue={String(delayDays)} type="number" />
          <Field label="Capacity" name="capacity" defaultValue={String(capacity)} type="number" />
          <Field label="Seed" name="seed" defaultValue={String(seed)} type="number" />
          <button type="submit" className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
            Run simulation
          </button>
        </form>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-2">
        <V8SectionPanel kicker="Baseline" title="Captured snapshot" summary="The snapshot stays immutable after capture and acts as the baseline for all comparisons.">
          <div className="grid gap-3 sm:grid-cols-2">
            <MiniStat label="Baseline days" value={`${snapshot.baseline.totalDays}`} detail={`capacity ${snapshot.baseline.capacity}`} />
            <MiniStat label="Baseline cost" value={`$${(snapshot.baseline.totalCostMicros / 1_000_000).toFixed(2)}`} detail="micros converted" />
            <MiniStat label="Baseline conflicts" value={`${snapshot.baseline.conflictDays}`} detail="should stay low" />
            <MiniStat label="Impacted" value={`${snapshot.baseline.impactedTaskCount}`} detail="delay inputs" />
          </div>

          <div className="mt-5 space-y-3">
            {snapshot.tasks.map((task) => (
              <div key={task.id} className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-white">{task.title}</div>
                    <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{task.role} · {task.status}</div>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {task.durationDays}d
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Simulation" title="Deterministic result" summary="The same snapshot, seed, and variables always produce the same output.">
          <div className="grid gap-3 sm:grid-cols-2">
            <MiniStat label="Simulated days" value={`${result.simulated.totalDays}`} detail={`delta ${signed(result.comparison.totalDaysDelta)}`} />
            <MiniStat label="Simulated cost" value={`$${(result.simulated.totalCostMicros / 1_000_000).toFixed(2)}`} detail={`delta ${signedMicros(result.comparison.totalCostMicrosDelta)}`} />
            <MiniStat label="Conflicts" value={`${result.simulated.conflictDays}`} detail={`delta ${signed(result.comparison.conflictDaysDelta)}`} />
            <MiniStat label="Parallel tasks" value={`${result.simulated.maxParallel}`} detail={`delta ${signed(result.comparison.maxParallelDelta)}`} />
          </div>

          <div className="mt-5 space-y-3">
            <ResultBlock title="Risk events" items={result.riskEvents} />
            <ResultBlock title="Recommendations" items={result.recommendations} />
          </div>
        </V8SectionPanel>
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <V8SectionPanel kicker="Lineage" title="Evidence trail" summary="Each run carries the source snapshot, engine version, and stable hashes.">
          <div className="grid gap-3">
            <InfoRow label="Source snapshot" value={result.lineage.sourceSnapshot} />
            <InfoRow label="Scenario version" value={String(result.lineage.scenarioVersion)} />
            <InfoRow label="Engine version" value={result.lineage.engineVersion} />
            <InfoRow label="Input hash" value={result.lineage.inputHash.slice(0, 16)} />
            <InfoRow label="Result hash" value={result.lineage.resultHash.slice(0, 16)} />
          </div>
        </V8SectionPanel>

        <V8SectionPanel kicker="Comparison" title="Baseline versus simulated" summary="The delta view keeps the POC honest about what changed and why.">
          <div className="grid gap-3">
            <InfoRow label="Total days delta" value={signed(result.comparison.totalDaysDelta)} />
            <InfoRow label="Cost delta" value={signedMicros(result.comparison.totalCostMicrosDelta)} />
            <InfoRow label="Conflict days delta" value={signed(result.comparison.conflictDaysDelta)} />
            <InfoRow label="Impact delta" value={signed(result.comparison.impactedTaskCountDelta)} />
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            This result is a prediction only. It must not be treated as a live project change or an automatic scheduling action.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/v8/memory" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 transition hover:border-sky-300/30 hover:bg-white/8">
              Open memory POC
            </Link>
            <Link href="/v8/improvements" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-100 transition hover:border-sky-300/30 hover:bg-white/8">
              Open self-improvement POC
            </Link>
          </div>
        </V8SectionPanel>
      </div>
    </V8Shell>
  )
}

function resolveProject(
  projects: Awaited<ReturnType<typeof listProjectWorkspaceItems>>,
  projectId?: string,
) {
  if (!projectId) return projects[0] ?? null
  return projects.find((project) => project.project.id === projectId) ?? projects[0] ?? null
}

function resolveTaskId(tasks: Array<{ id: string }>, taskId?: string) {
  if (!taskId) return tasks[0]?.id ?? null
  return tasks.find((task) => task.id === taskId)?.id ?? tasks[0]?.id ?? null
}

function parseNumber(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value)
}

function signedMicros(value: number) {
  const micros = value / 1_000_000
  return `${value > 0 ? '+' : ''}$${micros.toFixed(2)}`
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

function ResultBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{title}</div>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-200">
        {items.map((item) => (
          <li key={item} className="rounded-xl bg-black/20 px-3 py-2">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[1rem] border border-white/10 bg-black/20 px-4 py-3">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="text-sm font-medium text-white">{value}</div>
    </div>
  )
}

function Field({
  label,
  name,
  defaultValue,
  type = 'text',
  options,
}: {
  label: string
  name: string
  defaultValue: string
  type?: 'text' | 'number'
  options?: Array<{ value: string; label: string }>
}) {
  return (
    <label className="grid gap-2 text-sm text-slate-200">
      <span className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</span>
      {options ? (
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
          type={type}
          defaultValue={defaultValue}
          className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-300/40"
        />
      )}
    </label>
  )
}
