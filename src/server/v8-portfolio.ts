import type { ProjectApprovalRow, ProjectRow, ProjectTaskDependencyRow, ProjectTaskRow } from '@/db/schema'

export interface PortfolioSnapshotInput {
  projects: ProjectRow[]
  tasks: ProjectTaskRow[]
  dependencies: ProjectTaskDependencyRow[]
  approvals: ProjectApprovalRow[]
  selectedProjectId?: string | null
}

export interface PortfolioProjectSummary {
  project: ProjectRow
  tasks: ProjectTaskRow[]
  approvalCount: number
  requestedApprovalCount: number
  readyTaskCount: number
  blockedTaskCount: number
  dependencyCount: number
}

export interface PortfolioGoalGroup {
  goal: string
  programLabel: string
  projects: PortfolioProjectSummary[]
}

export interface PortfolioSnapshot {
  goalGroups: PortfolioGoalGroup[]
  selectedProject: PortfolioProjectSummary | null
  dependencies: ProjectTaskDependencyRow[]
  totals: {
    goals: number
    programs: number
    projects: number
    tasks: number
    dependencies: number
    approvals: number
    requestedApprovals: number
    readyTasks: number
    blockedTasks: number
  }
}

export function buildGoalPortfolioSnapshot(input: PortfolioSnapshotInput): PortfolioSnapshot {
  const taskByProjectId = groupBy(input.tasks, (task) => task.projectId)
  const dependenciesByTaskId = groupBy(input.dependencies, (dependency) => dependency.taskId)
  const approvalsByProjectId = groupBy(input.approvals, (approval) => approval.projectId)

  const projectSummaries = input.projects.map<PortfolioProjectSummary>((project) => {
    const tasks = [...(taskByProjectId.get(project.id) ?? [])].sort((a, b) => a.createdAt - b.createdAt)
    const dependencyCount = tasks.reduce((count, task) => count + (dependenciesByTaskId.get(task.id)?.length ?? 0), 0)
    const approvalRows = approvalsByProjectId.get(project.id) ?? []
    return {
      project,
      tasks,
      approvalCount: approvalRows.length,
      requestedApprovalCount: approvalRows.filter((approval) => approval.status === 'REQUESTED').length,
      readyTaskCount: tasks.filter((task) => task.status === 'READY').length,
      blockedTaskCount: tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length,
      dependencyCount,
    }
  })

  const goalGroupsMap = new Map<string, PortfolioProjectSummary[]>()
  for (const summary of projectSummaries) {
    const existing = goalGroupsMap.get(summary.project.goal)
    if (existing) existing.push(summary)
    else goalGroupsMap.set(summary.project.goal, [summary])
  }

  const goalGroups = [...goalGroupsMap.entries()]
    .map(([goal, projects]) => ({
      goal,
      programLabel: `Program lane: ${shorten(goal, 72)}`,
      projects: [...projects].sort((a, b) => b.project.updatedAt - a.project.updatedAt),
    }))
    .sort((a, b) => a.goal.localeCompare(b.goal))

  const selectedProjectId = input.selectedProjectId ?? input.projects[0]?.id ?? null
  const selectedProject = selectedProjectId
    ? projectSummaries.find((summary) => summary.project.id === selectedProjectId) ?? projectSummaries[0] ?? null
    : projectSummaries[0] ?? null

  return {
    goalGroups,
    selectedProject,
    dependencies: input.dependencies,
    totals: {
      goals: goalGroups.length,
      programs: goalGroups.length,
      projects: projectSummaries.length,
      tasks: input.tasks.length,
      dependencies: input.dependencies.length,
      approvals: input.approvals.length,
      requestedApprovals: input.approvals.filter((approval) => approval.status === 'REQUESTED').length,
      readyTasks: input.tasks.filter((task) => task.status === 'READY').length,
      blockedTasks: input.tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length,
    },
  }
}

export function buildGoalPortfolioMermaid(snapshot: PortfolioSnapshot): string {
  const lines: string[] = ['flowchart LR']
  const taskNodeById = new Map<string, string>()

  snapshot.goalGroups.forEach((group, goalIndex) => {
    const goalNode = `goal_${goalIndex}`
    const programNode = `program_${goalIndex}`
    lines.push(`${goalNode}["Goal: ${escapeMermaidLabel(group.goal)}"]`)
    lines.push(`${programNode}["${escapeMermaidLabel(group.programLabel)}"]`)
    lines.push(`${goalNode} --> ${programNode}`)

    group.projects.forEach((summary, projectIndex) => {
      const projectNode = `project_${goalIndex}_${projectIndex}`
      lines.push(`${projectNode}["Project: ${escapeMermaidLabel(summary.project.name)}\\n${escapeMermaidLabel(summary.project.status)}"]`)
      lines.push(`${programNode} --> ${projectNode}`)

      summary.tasks.forEach((task, taskIndex) => {
        const taskNode = `task_${goalIndex}_${projectIndex}_${taskIndex}`
        taskNodeById.set(task.id, taskNode)
        lines.push(`${taskNode}["Task: ${escapeMermaidLabel(task.title)}\\n${escapeMermaidLabel(task.status)}"]`)
        lines.push(`${projectNode} --> ${taskNode}`)
      })
    })
  })

  const dependencyEdges = new Set<string>()
  for (const dependency of snapshot.dependencies) {
    const fromNode = taskNodeById.get(dependency.dependsOnTaskId)
    const toNode = taskNodeById.get(dependency.taskId)
    if (!fromNode || !toNode) continue
    const edge = `${fromNode} --> ${toNode}`
    if (!dependencyEdges.has(edge)) {
      dependencyEdges.add(edge)
      lines.push(edge)
    }
  }

  return lines.join('\n')
}

function groupBy<T, K extends string>(items: T[], readKey: (item: T) => K): Map<K, T[]> {
  const result = new Map<K, T[]>()
  for (const item of items) {
    const key = readKey(item)
    const existing = result.get(key)
    if (existing) existing.push(item)
    else result.set(key, [item])
  }
  return result
}

function shorten(value: string, maxLength: number): string {
  const trimmed = value.trim().replace(/\s+/g, ' ')
  if (trimmed.length <= maxLength) return trimmed
  return `${trimmed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`
}

function escapeMermaidLabel(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ')
}
