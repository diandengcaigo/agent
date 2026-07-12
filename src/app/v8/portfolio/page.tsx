import Link from 'next/link'
import { desc, inArray } from 'drizzle-orm'
import { ArrowRight, FolderKanban, Layers3, ListChecks, Target } from 'lucide-react'
import type { ReactNode } from 'react'

import { ProjectTasksPanel } from '@/components/project-tasks-panel'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { db, schema } from '@/db/client'
import { buildGoalPortfolioMermaid, buildGoalPortfolioSnapshot } from '@/server/v8-portfolio'

import { PortfolioDiagram } from './portfolio-diagram'
import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'

export const dynamic = 'force-dynamic'

type PortfolioSearchParams = Record<string, string | string[] | undefined>

export default async function V8PortfolioPage({
  searchParams,
}: {
  searchParams?: Promise<PortfolioSearchParams>
}) {
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const selectedProjectId = readSearchParam(resolvedSearchParams.projectId)

  const projects = await db.query.projects.findMany({
    orderBy: [desc(schema.projects.updatedAt)],
  })
  const projectIds = projects.map((project) => project.id)
  const [tasks, approvals] = await Promise.all([
    projectIds.length
      ? db.query.projectTasks.findMany({
          where: inArray(schema.projectTasks.projectId, projectIds),
          orderBy: [desc(schema.projectTasks.updatedAt)],
        })
      : Promise.resolve([]),
    projectIds.length
      ? db.query.projectApprovals.findMany({
          where: inArray(schema.projectApprovals.projectId, projectIds),
          orderBy: [desc(schema.projectApprovals.createdAt)],
        })
      : Promise.resolve([]),
  ])

  const taskIds = tasks.map((task) => task.id)
  const projectDependencies = taskIds.length
    ? await db.query.projectTaskDependencies.findMany({
        where: inArray(schema.projectTaskDependencies.taskId, taskIds),
      })
    : []

  const snapshot = buildGoalPortfolioSnapshot({
    projects,
    tasks,
    dependencies: projectDependencies,
    approvals,
    selectedProjectId,
  })
  const graphSource = buildGoalPortfolioMermaid(snapshot)
  const selectedProject = snapshot.selectedProject
  const selectedProjectTasks = selectedProject?.tasks ?? []
  const selectedProjectIdResolved = selectedProject?.project.id ?? null
  const selectedProjectDependencies = selectedProjectIdResolved
    ? projectDependencies.filter((dependency) => selectedProjectTasks.some((task) => task.id === dependency.taskId))
    : []

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP2"
        title="Goal-to-portfolio orchestration"
        titleAccent="is traceable"
        summary="WP2 now renders a live goal → program → project → task trace on top of the existing project runtime. The program layer is synthetic at POC stage and is derived from live goal clusters, so the graph proves traceability without inventing a new persisted entity."
        primaryHref="/projects"
        primaryLabel="Open projects"
        secondaryHref="/v8/poc"
        secondaryLabel="Back to POC hub"
        metrics={[
          { label: 'Goals', value: String(snapshot.totals.goals), hint: 'live clusters' },
          { label: 'Projects', value: String(snapshot.totals.projects), hint: 'portfolio nodes' },
          { label: 'Tasks', value: String(snapshot.totals.tasks), hint: 'execution DAG' },
        ]}
        sideTitle="WP2 signals"
        sideItems={[
          'Goal clusters are drawn from live project.goal values.',
          'Program lanes are synthetic at POC stage and are explicitly labeled as such.',
          'Task execution stays on the existing project task loop.',
        ]}
        sideStats={[
          { label: 'Dependencies', value: String(snapshot.totals.dependencies), hint: 'task edges' },
          { label: 'Approvals', value: String(snapshot.totals.approvals), hint: 'governance records' },
          { label: 'Target', value: 'First POC', hint: 'WP2' },
        ]}
      />

      <V8SectionPanel
        kicker="Graph"
        title="Goal to task trace"
        summary="A single Mermaid view now links goals, synthetic program lanes, projects, and task execution nodes from the live workspace."
      >
        <PortfolioDiagram source={graphSource} className="min-h-[28rem]" />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <InfoTile icon={<Target className="size-4 text-sky-200" />} label="Goal" value="live project.goal clusters" />
          <InfoTile icon={<Layers3 className="size-4 text-sky-200" />} label="Program" value="synthetic lane for traceability" />
          <InfoTile icon={<ListChecks className="size-4 text-sky-200" />} label="Task loop" value="existing project_tasks + dependencies" />
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Portfolio"
        title="Goal clusters and project lanes"
        summary="Each goal groups one or more projects, and each project can be inspected or driven through its own task loop."
      >
        <div className="grid gap-5 xl:grid-cols-2">
          {snapshot.goalGroups.map((group) => (
            <Card key={group.goal} className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="border-b border-white/10">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <FolderKanban className="size-4 text-sky-200" />
                      {group.programLabel}
                    </CardTitle>
                    <CardDescription className="mt-1 text-slate-300">{group.goal}</CardDescription>
                  </div>
                  <Badge variant="outline" className="border-white/15 text-slate-200">
                    {group.projects.length} project{group.projects.length === 1 ? '' : 's'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {group.projects.map((summary) => (
                  <div key={summary.project.id} className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-white">{summary.project.name}</h3>
                          <Badge variant={projectStatusVariant(summary.project.status)}>{summary.project.status}</Badge>
                        </div>
                        <p className="mt-1 text-sm leading-6 text-slate-300">{summary.project.goal}</p>
                      </div>
                      <div className="text-right text-[11px] uppercase tracking-[0.22em] text-slate-400">
                        v{summary.project.version}
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <StatPill label="Tasks" value={summary.tasks.length} />
                      <StatPill label="Ready" value={summary.readyTaskCount} />
                      <StatPill label="Blocked" value={summary.blockedTaskCount} />
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <StatPill label="Approvals" value={summary.approvalCount} />
                      <StatPill label="Requested" value={summary.requestedApprovalCount} />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link href={`/projects/${summary.project.id}`} className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                        Open project
                      </Link>
                      <Link href={`/projects/${summary.project.id}/tasks`} className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                        Open tasks
                      </Link>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Execution"
        title="Selected project task loop"
        summary="The chosen project keeps the original execution loop intact: create task, claim ready task, complete running task."
      >
        {selectedProject ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)]">
            <Card className="border-white/10 bg-white/5 text-slate-50">
              <CardHeader className="border-b border-white/10">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ArrowRight className="size-4 text-sky-200" />
                  Selected project
                </CardTitle>
                <CardDescription className="text-slate-300">
                  {selectedProject.project.name} · version v{selectedProject.project.version}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Goal</div>
                  <p className="mt-2 text-sm leading-6 text-slate-200">{selectedProject.project.goal}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <StatPill label="Dependencies" value={selectedProject.dependencyCount} />
                  <StatPill label="Approval rows" value={selectedProject.approvalCount} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/projects/${selectedProject.project.id}`} className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Open workspace
                  </Link>
                  <Link href="/projects" className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10">
                    Switch project
                  </Link>
                </div>
                {selectedProjectDependencies.length > 0 ? (
                  <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                    <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Live dependency rows</div>
                    <div className="mt-2 space-y-2 text-xs text-slate-300">
                      {selectedProjectDependencies.slice(0, 6).map((dependency) => (
                        <div key={`${dependency.taskId}-${dependency.dependsOnTaskId}`} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono">
                          {dependency.dependsOnTaskId} → {dependency.taskId}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <div className="min-w-0">
              <ProjectTasksPanel projectId={selectedProject.project.id} tasks={selectedProjectTasks} />
            </div>
          </div>
        ) : (
          <Card className="border-dashed border-white/15 bg-white/5 text-slate-50">
            <CardContent className="p-6 text-sm text-slate-300">
              No projects are available yet. Create one from <Link href="/projects/new" className="text-sky-200 underline underline-offset-4">Projects</Link> to activate the portfolio trace.
            </CardContent>
          </Card>
        )}
      </V8SectionPanel>
    </V8Shell>
  )
}

function readSearchParam(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] ?? '' : value ?? ''
  const trimmed = raw.trim()
  return trimmed.length > 0 ? trimmed : null
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
      <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="mt-1 text-lg font-semibold text-white">{value}</div>
    </div>
  )
}

function InfoTile({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-slate-400">
        {icon}
        {label}
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-200">{value}</p>
    </div>
  )
}

function projectStatusVariant(status: string): 'default' | 'secondary' | 'outline' {
  if (status === 'COMPLETED') return 'secondary'
  if (status === 'FAILED' || status === 'TERMINATED') return 'outline'
  return 'default'
}
