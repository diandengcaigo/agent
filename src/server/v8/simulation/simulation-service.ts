import { createHash, randomUUID } from 'node:crypto'

import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProjectRow, ProjectTaskRow } from '@/db/schema'

export type SimulationStatus = 'DRAFT' | 'READY' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'ARCHIVED'

export interface SimulationVariable {
  taskId: string
  delayDays: number
}

export interface SimulationSnapshot {
  projectId: string
  organizationId: string
  projectName: string
  projectGoal: string
  projectStatus: ProjectRow['status']
  taskCount: number
  tasks: SimulationTask[]
  dependencies: SimulationDependency[]
  baseline: SimulationOutcome
  capturedAt: number
}

export interface SimulationTask {
  id: string
  title: string
  status: ProjectTaskRow['status']
  role: ProjectTaskRow['role']
  kind: string
  durationDays: number
}

export interface SimulationDependency {
  taskId: string
  dependsOnTaskId: string
}

export interface SimulationOutcome {
  capacity: number
  totalDays: number
  maxParallel: number
  conflictDays: number
  totalCostMicros: number
  impactedTaskCount: number
  taskTimeline: Array<{
    taskId: string
    startDay: number
    finishDay: number
  }>
}

export interface SimulationComparison {
  totalDaysDelta: number
  maxParallelDelta: number
  conflictDaysDelta: number
  totalCostMicrosDelta: number
  impactedTaskCountDelta: number
}

export interface SimulationResult {
  snapshot: SimulationSnapshot
  variables: SimulationVariable[]
  seed: number
  engineVersion: string
  simulated: SimulationOutcome
  comparison: SimulationComparison
  riskEvents: string[]
  recommendations: string[]
  lineage: SimulationLineage
  inputHash: string
  resultHash: string
}

export interface SimulationLineage {
  sourceSnapshot: string
  scenarioVersion: number
  engineVersion: string
  inputHash: string
  resultHash: string
}

export interface SimulationScenarioRecord {
  id: string
  organizationId: string
  projectId: string
  name: string
  sourceSnapshotId: string
  scenarioType: 'project-delay'
  status: SimulationStatus
  variables: SimulationVariable[]
  seed: number
  createdBy: string
  createdAt: number
  updatedAt: number
  snapshot: SimulationSnapshot
  result: SimulationResult | null
}

const scenarios = new Map<string, SimulationScenarioRecord>()
const ENGINE_VERSION = 'v8-simulation-engine-1'
const DEFAULT_CAPACITY = 3

export async function listSimulationScenarios(organizationId: string): Promise<SimulationScenarioRecord[]> {
  return Array.from(scenarios.values())
    .filter((scenario) => scenario.organizationId === organizationId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map(cloneScenario)
}

export async function createSimulationScenario(input: {
  organizationId: string
  projectId: string
  name?: string
  createdBy?: string
  variables?: SimulationVariable[]
  seed?: number
}): Promise<SimulationScenarioRecord> {
  const snapshot = await captureSimulationSnapshot(input.organizationId, input.projectId)
  const now = Date.now()
  const scenario: SimulationScenarioRecord = {
    id: randomUUID(),
    organizationId: input.organizationId,
    projectId: input.projectId,
    name: input.name?.trim() || `${snapshot.projectName} simulation`,
    sourceSnapshotId: snapshot.projectId,
    scenarioType: 'project-delay',
    status: 'READY',
    variables: normalizeVariables(input.variables ?? []),
    seed: input.seed ?? 13,
    createdBy: input.createdBy?.trim() || 'local-user',
    createdAt: now,
    updatedAt: now,
    snapshot,
    result: null,
  }
  scenarios.set(scenario.id, scenario)
  return cloneScenario(scenario)
}

export async function getSimulationScenario(
  scenarioId: string,
  organizationId: string,
): Promise<SimulationScenarioRecord | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId) return null
  return cloneScenario(scenario)
}

export async function setSimulationVariables(
  scenarioId: string,
  organizationId: string,
  variables: SimulationVariable[],
): Promise<SimulationScenarioRecord | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId) return null
  scenario.variables = normalizeVariables(variables)
  scenario.status = 'READY'
  scenario.updatedAt = Date.now()
  scenario.result = null
  scenarios.set(scenarioId, scenario)
  return cloneScenario(scenario)
}

export async function recaptureSimulationSnapshot(
  scenarioId: string,
  organizationId: string,
): Promise<SimulationScenarioRecord | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId) return null
  scenario.snapshot = await captureSimulationSnapshot(organizationId, scenario.projectId)
  scenario.status = 'READY'
  scenario.updatedAt = Date.now()
  scenario.result = null
  scenarios.set(scenarioId, scenario)
  return cloneScenario(scenario)
}

export async function runSimulationScenario(
  scenarioId: string,
  organizationId: string,
): Promise<SimulationResult | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId) return null
  scenario.status = 'RUNNING'
  scenario.updatedAt = Date.now()
  const result = runSimulation(scenario.snapshot, scenario.variables, scenario.seed)
  scenario.status = 'COMPLETED'
  scenario.updatedAt = Date.now()
  scenario.result = result
  scenarios.set(scenarioId, scenario)
  return cloneResult(result)
}

export async function getSimulationResults(
  scenarioId: string,
  organizationId: string,
): Promise<SimulationResult | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId || !scenario.result) return null
  return cloneResult(scenario.result)
}

export async function getSimulationLineage(
  scenarioId: string,
  organizationId: string,
): Promise<SimulationLineage | null> {
  const scenario = scenarios.get(scenarioId)
  if (!scenario || scenario.organizationId !== organizationId) return null
  if (scenario.result) return { ...scenario.result.lineage }
  const inputHash = hashJson({
    projectId: scenario.projectId,
    variables: scenario.variables,
    seed: scenario.seed,
    snapshot: scenario.snapshot,
  })
  return {
    sourceSnapshot: scenario.snapshot.projectId,
    scenarioVersion: 1,
    engineVersion: ENGINE_VERSION,
    inputHash,
    resultHash: hashJson({ inputHash, result: 'pending' }),
  }
}

export async function captureSimulationSnapshot(
  organizationId: string,
  projectId: string,
): Promise<SimulationSnapshot> {
  const project = await db.query.projects.findFirst({
    where: and(eq(schema.projects.id, projectId), eq(schema.projects.ownerId, organizationId)),
  })
  if (!project) {
    throw new Error(`Project ${projectId} is not accessible for organization ${organizationId}`)
  }

  const [tasks, dependencies] = await Promise.all([
    db.query.projectTasks.findMany({
      where: eq(schema.projectTasks.projectId, projectId),
    }),
    db.query.projectTaskDependencies.findMany(),
  ])

  const projectTaskIds = new Set(tasks.map((task) => task.id))
  const scopedDependencies = dependencies.filter((dependency) => projectTaskIds.has(dependency.taskId))

  const taskGraph = tasks.map((task) => mapTask(task))
  const baseline = buildOutcome(taskGraph, scopedDependencies, [], DEFAULT_CAPACITY)

  return {
    projectId: project.id,
    organizationId,
    projectName: project.name,
    projectGoal: project.goal,
    projectStatus: project.status,
    taskCount: tasks.length,
    tasks: taskGraph,
    dependencies: scopedDependencies.map((dependency) => ({
      taskId: dependency.taskId,
      dependsOnTaskId: dependency.dependsOnTaskId,
    })),
    baseline,
    capturedAt: Date.now(),
  }
}

export function buildDemoSimulationSnapshot(organizationId = 'local-user'): SimulationSnapshot {
  const tasks: SimulationTask[] = [
    { id: 'demo-plan', title: 'Plan', status: 'READY', role: 'pm', kind: 'implementation', durationDays: 2 },
    { id: 'demo-build', title: 'Build', status: 'READY', role: 'developer', kind: 'implementation', durationDays: 3 },
    { id: 'demo-review', title: 'Review', status: 'READY', role: 'reviewer', kind: 'implementation', durationDays: 1 },
  ]
  const dependencies: SimulationDependency[] = [
    { taskId: 'demo-build', dependsOnTaskId: 'demo-plan' },
    { taskId: 'demo-review', dependsOnTaskId: 'demo-build' },
  ]
  const baseline = buildOutcome(tasks, dependencies, [], DEFAULT_CAPACITY)

  return {
    projectId: 'demo-project',
    organizationId,
    projectName: 'Simulation Demo Project',
    projectGoal: 'Demonstrate read-only deterministic simulation',
    projectStatus: 'EXECUTING',
    taskCount: tasks.length,
    tasks,
    dependencies,
    baseline,
    capturedAt: Date.now(),
  }
}

export function runSimulation(
  snapshot: SimulationSnapshot,
  variables: SimulationVariable[],
  seed = 13,
): SimulationResult {
  const normalizedVariables = normalizeVariables(variables)
  const capacity = normalizedVariables.find((variable) => variable.taskId === '__capacity__')?.delayDays ?? snapshot.baseline.capacity
  const simulated = buildOutcome(snapshot.tasks, snapshot.dependencies, normalizedVariables, capacity)
  const comparison: SimulationComparison = {
    totalDaysDelta: simulated.totalDays - snapshot.baseline.totalDays,
    maxParallelDelta: simulated.maxParallel - snapshot.baseline.maxParallel,
    conflictDaysDelta: simulated.conflictDays - snapshot.baseline.conflictDays,
    totalCostMicrosDelta: simulated.totalCostMicros - snapshot.baseline.totalCostMicros,
    impactedTaskCountDelta: simulated.impactedTaskCount - snapshot.baseline.impactedTaskCount,
  }
  const inputHash = hashJson({ snapshot, normalizedVariables, seed, engineVersion: ENGINE_VERSION })
  const resultHash = hashJson({ inputHash, simulated, comparison })

  return {
    snapshot,
    variables: normalizedVariables,
    seed,
    engineVersion: ENGINE_VERSION,
    simulated,
    comparison,
    riskEvents: buildRiskEvents(comparison, simulated),
    recommendations: buildRecommendations(comparison, normalizedVariables),
    lineage: {
      sourceSnapshot: snapshot.projectId,
      scenarioVersion: 1,
      engineVersion: ENGINE_VERSION,
      inputHash,
      resultHash,
    },
    inputHash,
    resultHash,
  }
}

function buildOutcome(
  tasks: SimulationTask[],
  dependencies: SimulationDependency[],
  variables: SimulationVariable[],
  capacity: number,
): SimulationOutcome {
  const durationByTaskId = new Map<string, number>()
  for (const task of tasks) {
    const delay = variables.find((variable) => variable.taskId === task.id)?.delayDays ?? 0
    durationByTaskId.set(task.id, Math.max(1, task.durationDays + delay))
  }

  const predecessorMap = new Map<string, string[]>()
  const successorMap = new Map<string, string[]>()
  for (const task of tasks) {
    predecessorMap.set(task.id, [])
    successorMap.set(task.id, [])
  }
  for (const dependency of dependencies) {
    predecessorMap.get(dependency.taskId)?.push(dependency.dependsOnTaskId)
    successorMap.get(dependency.dependsOnTaskId)?.push(dependency.taskId)
  }

  const indegree = new Map<string, number>()
  for (const task of tasks) {
    indegree.set(task.id, predecessorMap.get(task.id)?.length ?? 0)
  }

  const queue = tasks.filter((task) => (indegree.get(task.id) ?? 0) === 0).map((task) => task.id)
  const orderedTaskIds: string[] = []
  while (queue.length > 0) {
    const current = queue.shift()!
    orderedTaskIds.push(current)
    for (const next of successorMap.get(current) ?? []) {
      indegree.set(next, (indegree.get(next) ?? 0) - 1)
      if ((indegree.get(next) ?? 0) === 0) {
        queue.push(next)
      }
    }
  }
  for (const task of tasks) {
    if (!orderedTaskIds.includes(task.id)) orderedTaskIds.push(task.id)
  }

  const timeline = new Map<string, { startDay: number; finishDay: number }>()
  for (const taskId of orderedTaskIds) {
    const predecessors = predecessorMap.get(taskId) ?? []
    const startDay = predecessors.length === 0
      ? 0
      : Math.max(...predecessors.map((predecessorId) => timeline.get(predecessorId)?.finishDay ?? 0))
    const finishDay = startDay + (durationByTaskId.get(taskId) ?? 1)
    timeline.set(taskId, { startDay, finishDay })
  }

  const taskTimeline = orderedTaskIds.map((taskId) => ({
    taskId,
    startDay: timeline.get(taskId)?.startDay ?? 0,
    finishDay: timeline.get(taskId)?.finishDay ?? 0,
  }))

  const totalDays = taskTimeline.reduce((max, item) => Math.max(max, item.finishDay), 0)
  const demandByDay = Array.from({ length: Math.max(totalDays, 1) }, () => 0)
  for (const task of taskTimeline) {
    for (let day = task.startDay; day < task.finishDay; day += 1) {
      demandByDay[day] = (demandByDay[day] ?? 0) + 1
    }
  }

  const maxParallel = demandByDay.reduce((max, demand) => Math.max(max, demand), 0)
  const conflictDays = demandByDay.filter((demand) => demand > capacity).length
  const totalCostMicros = taskTimeline.reduce((sum, task) => sum + (task.finishDay - task.startDay) * 100_000, 0)
  const impactedTaskCount = variables.filter((variable) => variable.taskId !== '__capacity__' && variable.delayDays > 0).length

  return {
    capacity,
    totalDays,
    maxParallel,
    conflictDays,
    totalCostMicros,
    impactedTaskCount,
    taskTimeline,
  }
}

function buildRiskEvents(comparison: SimulationComparison, simulated: SimulationOutcome): string[] {
  const events = []
  if (comparison.totalDaysDelta > 0) {
    events.push(`Critical path slipped by ${comparison.totalDaysDelta} day(s).`)
  }
  if (comparison.conflictDaysDelta > 0) {
    events.push(`Capacity conflicts increased by ${comparison.conflictDaysDelta} day(s).`)
  }
  if (simulated.maxParallel > simulated.capacity) {
    events.push('Parallel demand exceeds simulated capacity.')
  }
  return events.length > 0 ? events : ['No new risk events detected.']
}

function buildRecommendations(comparison: SimulationComparison, variables: SimulationVariable[]): string[] {
  if (variables.length === 0) {
    return ['Add a delay or capacity scenario to explore the twin.']
  }
  const recommendations = ['Review the critical path before approving live changes.']
  if (comparison.conflictDaysDelta > 0) {
    recommendations.push('Increase capacity or re-sequence blocked tasks.')
  }
  if (comparison.totalDaysDelta > 0) {
    recommendations.push('Reassign one predecessor task to a faster lane.')
  }
  return recommendations
}

function normalizeVariables(variables: SimulationVariable[]): SimulationVariable[] {
  return variables
    .filter((variable) => variable.taskId.trim().length > 0 && Number.isFinite(variable.delayDays))
    .map((variable) => ({
      taskId: variable.taskId.trim(),
      delayDays: Math.trunc(variable.delayDays),
    }))
}

function mapTask(task: ProjectTaskRow): SimulationTask {
  return {
    id: task.id,
    title: task.title,
    status: task.status,
    role: task.role,
    kind: task.kind,
    durationDays: deterministicDuration(task),
  }
}

function deterministicDuration(task: ProjectTaskRow): number {
  const statusWeight: Record<ProjectTaskRow['status'], number> = {
    DRAFT: 3,
    READY: 2,
    WAITING_DEPENDENCY: 4,
    BLOCKED: 5,
    RUNNING: 3,
    REVIEW_REQUIRED: 2,
    COMPLETED: 1,
    FAILED: 5,
    CANCELLED: 1,
  }
  const roleWeight: Record<ProjectTaskRow['role'], number> = {
    pm: 2,
    architect: 3,
    developer: 4,
    reviewer: 2,
    qa: 2,
  }
  const hashWeight = stableNumber(task.id, 3)
  return Math.max(1, statusWeight[task.status] + roleWeight[task.role] + hashWeight)
}

function stableNumber(value: string, modulo: number): number {
  const digest = createHash('sha256').update(value).digest('hex')
  return Number.parseInt(digest.slice(0, 8), 16) % modulo
}

function hashJson(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

function cloneScenario(scenario: SimulationScenarioRecord): SimulationScenarioRecord {
  return {
    ...scenario,
    variables: scenario.variables.map((variable) => ({ ...variable })),
    snapshot: cloneSnapshot(scenario.snapshot),
    result: scenario.result ? cloneResult(scenario.result) : null,
  }
}

function cloneSnapshot(snapshot: SimulationSnapshot): SimulationSnapshot {
  return {
    ...snapshot,
    tasks: snapshot.tasks.map((task) => ({ ...task })),
    dependencies: snapshot.dependencies.map((dependency) => ({ ...dependency })),
    baseline: cloneOutcome(snapshot.baseline),
  }
}

function cloneOutcome(outcome: SimulationOutcome): SimulationOutcome {
  return {
    ...outcome,
    taskTimeline: outcome.taskTimeline.map((timeline) => ({ ...timeline })),
  }
}

function cloneResult(result: SimulationResult): SimulationResult {
  return {
    ...result,
    snapshot: cloneSnapshot(result.snapshot),
    variables: result.variables.map((variable) => ({ ...variable })),
    simulated: cloneOutcome(result.simulated),
    comparison: { ...result.comparison },
    riskEvents: [...result.riskEvents],
    recommendations: [...result.recommendations],
    lineage: { ...result.lineage },
  }
}
