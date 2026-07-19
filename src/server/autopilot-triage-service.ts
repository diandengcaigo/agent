import { desc, inArray } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type {
  AgentRunRow,
  ProjectTaskRow,
  ToolInvocationRow,
  WorkerLeaseRow,
} from '@/db/schema'
import type {
  AutopilotTriageIssue,
  AutopilotTriageSnapshot,
} from '@/shared/roadmap-domain-contracts'

const MAX_ISSUES = 30
const ONE_HOUR_MS = 60 * 60 * 1000

export async function getAutopilotTriageSnapshot(): Promise<AutopilotTriageSnapshot> {
  const [tasks, leases, runs, tools] = await Promise.all([
    db.query.projectTasks.findMany({
      where: inArray(schema.projectTasks.status, ['FAILED', 'BLOCKED', 'RUNNING']),
      orderBy: [desc(schema.projectTasks.updatedAt)],
      limit: MAX_ISSUES,
    }),
    db.select().from(schema.workerLeases).orderBy(desc(schema.workerLeases.createdAt)).all(),
    db.query.agentRuns.findMany({
      where: inArray(schema.agentRuns.status, ['failed', 'aborted', 'cancelled']),
      orderBy: [desc(schema.agentRuns.startedAt)],
      limit: MAX_ISSUES,
    }),
    db.query.toolInvocations.findMany({
      where: inArray(schema.toolInvocations.status, ['failed', 'aborted']),
      orderBy: [desc(schema.toolInvocations.updatedAt)],
      limit: MAX_ISSUES,
    }),
  ])

  const now = Date.now()
  const issues = [
    ...tasks.flatMap((task) => taskToIssue(task, now)),
    ...leases.flatMap((lease) => leaseToIssue(lease, now)),
    ...runs.map(runToIssue),
    ...tools.map(toolToIssue),
  ]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_ISSUES)

  const lowRisk = issues.filter((issue) => issue.risk === 'low').length
  const mediumRisk = issues.filter((issue) => issue.risk === 'medium').length
  const highRisk = issues.filter((issue) => issue.risk === 'high').length

  return {
    generatedAt: now,
    summary: {
      issues: issues.length,
      lowRisk,
      mediumRisk,
      highRisk,
      manualReview: issues.filter((issue) => issue.strategy === 'manual_review').length,
      automaticEligible: issues.filter((issue) => issue.risk !== 'high' && issue.strategy !== 'manual_review').length,
    },
    issues,
  }
}

function taskToIssue(task: ProjectTaskRow, now: number): AutopilotTriageIssue[] {
  if (task.status === 'RUNNING') {
    if (task.leaseExpiresAt === null || task.leaseExpiresAt >= now) return []
    return [
      {
        id: `project-task:${task.id}:expired-lease`,
        source: 'project_task',
        sourceId: task.id,
        projectId: task.projectId,
        title: task.title,
        classification: 'expired_lease',
        risk: 'medium',
        strategy: 'release_lease',
        evidence: [{ kind: 'event', id: task.id, label: 'Expired project task lease' }],
        nextAction: 'Release the expired lease through project recovery before reassigning work.',
        createdAt: task.updatedAt,
      },
    ]
  }

  if (task.status === 'FAILED') {
    return [
      {
        id: `project-task:${task.id}:failed`,
        source: 'project_task',
        sourceId: task.id,
        projectId: task.projectId,
        title: task.title,
        classification: 'failed_task',
        risk: 'medium',
        strategy: 'requeue_task',
        evidence: [{ kind: 'event', id: task.id, label: 'Failed project task' }],
        nextAction: 'Review task evidence, then requeue through recovery if the failure is repeatable and low risk.',
        createdAt: task.updatedAt,
      },
    ]
  }

  if (task.status === 'BLOCKED') {
    return [
      {
        id: `project-task:${task.id}:blocked`,
        source: 'project_task',
        sourceId: task.id,
        projectId: task.projectId,
        title: task.title,
        classification: 'blocked_task',
        risk: 'low',
        strategy: 'collect_evidence',
        evidence: [{ kind: 'event', id: task.id, label: 'Blocked project task' }],
        nextAction: 'Collect missing input or approval evidence before scheduling.',
        createdAt: task.updatedAt,
      },
    ]
  }

  return []
}

function leaseToIssue(lease: WorkerLeaseRow, now: number): AutopilotTriageIssue[] {
  if (lease.status !== 'active' || lease.expiresAt === null || lease.expiresAt >= now) return []
  return [
    {
      id: `worker-lease:${lease.id}:expired`,
      source: 'worker_lease',
      sourceId: lease.id,
      projectId: lease.projectId || null,
      title: `Expired worker lease for ${lease.taskId}`,
      classification: 'expired_lease',
      risk: lease.expiresAt < now - ONE_HOUR_MS ? 'medium' : 'low',
      strategy: 'release_lease',
      evidence: [{ kind: 'event', id: lease.id, label: 'Expired worker lease' }],
      nextAction: 'Release the worker lease, then inspect the task before retrying.',
      createdAt: lease.createdAt,
    },
  ]
}

function runToIssue(run: AgentRunRow): AutopilotTriageIssue {
  return {
    id: `agent-run:${run.id}:${run.status}`,
    source: 'agent_run',
    sourceId: run.id,
    projectId: null,
    title: run.error ?? `Agent run ${run.status}`,
    classification: 'failed_run',
    risk: run.status === 'cancelled' ? 'low' : 'medium',
    strategy: run.status === 'failed' ? 'retry_run' : 'manual_review',
    evidence: [{ kind: 'run', id: run.id, label: run.status }],
    nextAction:
      run.status === 'failed'
        ? 'Inspect the run error and retry only after confirming inputs are stable.'
        : 'Review why the run did not finish before creating follow-up work.',
    createdAt: run.finishedAt ?? run.startedAt,
  }
}

function toolToIssue(tool: ToolInvocationRow): AutopilotTriageIssue {
  return {
    id: `tool:${tool.id}:${tool.status}`,
    source: 'tool_invocation',
    sourceId: tool.id,
    projectId: tool.projectId,
    title: `${tool.toolName} ${tool.status}`,
    classification: 'failed_tool',
    risk: tool.riskLevel,
    strategy: tool.riskLevel === 'high' ? 'manual_review' : 'collect_evidence',
    evidence: [{ kind: 'tool_invocation', id: tool.id, label: tool.toolName }],
    nextAction:
      tool.riskLevel === 'high'
        ? 'Escalate high-risk tool failure to human review.'
        : 'Collect tool error evidence and decide whether a retry is safe.',
    createdAt: tool.updatedAt,
  }
}
