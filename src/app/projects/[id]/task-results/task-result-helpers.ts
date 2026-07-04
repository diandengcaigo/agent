import { z } from 'zod'

import { CODE_TASK_RUNNABLE_REQUIRED_EVIDENCE } from '@/server/dispatch-plan'
import type { RunToolEvidence } from '@/server/dispatch-run-evidence'
import type { DispatchPlanItem, TaskResultReport } from '@/shared/types'

export interface ProjectTaskSummary {
  id: string
  title: string
  description: string | null
  kind: string
  status: string
  assigneeAgentId: string | null
}

const RequiredCommandSchema = z.object({
  command: z.string().min(1),
  description: z.string().optional(),
  cwd: z.string().optional(),
  timeoutMs: z.number().int().positive().optional(),
})

export const TaskContractSchema = z.object({
  id: z.string().min(1),
  agentId: z.string().min(1),
  task: z.string().min(1),
  taskKind: z.enum(['code', 'test', 'review', 'design', 'doc', 'analysis']).optional(),
  acceptanceCriteria: z.array(z.string().min(1)).optional(),
  targetPaths: z.array(z.string().min(1)).optional(),
  requiredCommands: z.array(RequiredCommandSchema).optional(),
  requiredEvidence: z.array(z.string().min(1)).optional(),
})

export type TaskContractDraft = z.infer<typeof TaskContractSchema>

export function buildSampleTaskContract(task: ProjectTaskSummary): TaskContractDraft {
  const taskKind = mapProjectTaskKind(task.kind)
  const acceptanceCriteria = [
    `${task.title} is fully complete`,
    task.description?.trim() || 'The task description is reflected in the result report',
  ]

  const requiredCommands =
    taskKind === 'code'
      ? [
          {
            command: 'pnpm typecheck',
            description: 'Verify the code path still typechecks',
          },
          {
            command: 'pnpm test',
            description: 'Run the project verification suite',
          },
        ]
      : []

  return {
    id: task.id,
    agentId: task.assigneeAgentId ?? 'project-task-agent',
    task: task.title,
    ...(taskKind ? { taskKind } : {}),
    acceptanceCriteria,
    ...(requiredCommands.length > 0 ? { requiredCommands } : {}),
    ...(taskKind === 'code' ? { requiredEvidence: [CODE_TASK_RUNNABLE_REQUIRED_EVIDENCE] } : {}),
  }
}

export function buildSampleTaskResultReport(contract: TaskContractDraft): TaskResultReport {
  const acceptanceResults = (contract.acceptanceCriteria ?? []).map((criterion) => ({
    criterion,
    passed: true,
    evidence: `Confirmed while reviewing ${contract.id}.`,
  }))
  const commandsRun = (contract.requiredCommands ?? []).map((command) => ({
    command: command.command,
    exitCode: 0,
    ...(command.cwd ? { cwd: command.cwd } : { cwd: 'workspace' }),
    summary: command.description ?? 'Verification succeeded.',
  }))
  const tests = (contract.requiredCommands ?? []).map((command) => ({
    command: command.command,
    passed: true,
    summary: command.description ?? 'Verification succeeded.',
  }))

  return {
    status: 'complete',
    summary: `Completed ${contract.task}.`,
    ...(acceptanceResults.length > 0 ? { acceptanceResults } : {}),
    ...(commandsRun.length > 0 ? { commandsRun } : {}),
    ...(tests.length > 0 ? { tests } : {}),
  }
}

export function buildRunToolEvidence(report: TaskResultReport): RunToolEvidence {
  return {
    fileWrites: (report.filesChanged ?? []).map((file) => ({
      path: file.path,
      absolutePath: file.path,
      ...(file.action ? { applied: 'auto' as const } : {}),
    })),
    commands: [
      ...(report.commandsRun ?? []).map((command) => ({
        command: command.command,
        cwd: command.cwd ?? 'workspace',
        exitCode: command.exitCode,
        timedOut: command.timedOut ?? false,
        isError: false,
      })),
      ...(report.tests ?? []).map((test) => ({
        command: test.command,
        cwd: 'workspace',
        exitCode: test.passed ? 0 : 1,
        timedOut: false,
        isError: false,
      })),
    ],
  }
}

export function mapProjectTaskKind(kind: string): DispatchPlanItem['taskKind'] | undefined {
  switch (kind.trim().toLowerCase()) {
    case 'implementation':
      return 'code'
    case 'test':
    case 'review':
    case 'design':
    case 'doc':
    case 'analysis':
      return kind.trim().toLowerCase() as DispatchPlanItem['taskKind']
    default:
      return undefined
  }
}

