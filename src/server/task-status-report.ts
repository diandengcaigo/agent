import { z } from 'zod'

import type { AgentHandoffToolInput, AgentTaskStatusToolReport, TaskEvidence } from '@/shared/types'

export const REPORT_TASK_STATUS_TOOL_NAME = 'report_task_status'

const NonEmptyStringSchema = z.string().min(1)

const TaskEvidenceSchema = z.object({
  type: z.enum(['command', 'file', 'artifact', 'note']),
  label: NonEmptyStringSchema,
  command: z.string().optional(),
  path: z.string().optional(),
  artifactId: z.string().optional(),
  passed: z.boolean().optional(),
})

const AgentHandoffToolInputSchema = z.object({
  suggestedToAgentId: z.string().nullable().optional(),
  suggestedToAgentMention: z.string().optional(),
  objective: NonEmptyStringSchema,
  summary: NonEmptyStringSchema,
  reason: NonEmptyStringSchema,
  completed: z.array(NonEmptyStringSchema),
  pending: z.array(NonEmptyStringSchema),
  acceptanceCriteria: z.array(NonEmptyStringSchema),
  relevantFiles: z.array(NonEmptyStringSchema).default([]),
  changedFiles: z.array(NonEmptyStringSchema).default([]),
  artifactIds: z.array(NonEmptyStringSchema).default([]),
  evidence: z.array(TaskEvidenceSchema).default([]),
  requiredCapabilities: z.array(NonEmptyStringSchema).default([]),
  requestedTools: z.array(NonEmptyStringSchema).default([]),
  requestedPermissions: z.array(NonEmptyStringSchema).default([]),
  requestedActions: z.array(NonEmptyStringSchema).default([]),
  agentSuggestedRisk: z.enum(['low', 'medium', 'high']).optional(),
})

export const ReportTaskStatusArgsSchema = z
  .object({
    type: z.enum(['progress', 'blocked', 'handoff_requested']),
    summary: NonEmptyStringSchema,
    blockerType: z
      .enum([
        'dependency',
        'user_input',
        'approval',
        'missing_capability',
        'missing_tool',
        'external_condition',
        'unrecoverable',
      ])
      .optional(),
    blockers: z.array(NonEmptyStringSchema).optional(),
    completed: z.array(NonEmptyStringSchema).optional(),
    pending: z.array(NonEmptyStringSchema).optional(),
    changedFiles: z.array(NonEmptyStringSchema).optional(),
    artifactIds: z.array(NonEmptyStringSchema).optional(),
    evidence: z.array(TaskEvidenceSchema).optional(),
    handoff: AgentHandoffToolInputSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === 'blocked' && !value.blockerType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['blockerType'],
        message: 'blockerType is required when type is blocked',
      })
    }

    if (value.type === 'handoff_requested' && !value.handoff) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['handoff'],
        message: 'handoff is required when type is handoff_requested',
      })
      return
    }

    if (
      value.type === 'handoff_requested' &&
      value.handoff &&
      !value.handoff.suggestedToAgentId &&
      !value.handoff.suggestedToAgentMention?.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['handoff'],
        message: 'handoff target is required',
      })
    }
  })

export type ParsedTaskStatusReport = z.infer<typeof ReportTaskStatusArgsSchema>

function cleanString(value: string): string {
  return value.trim()
}

function cleanOptionalString(value: string | null | undefined): string | undefined {
  const cleaned = value?.trim()
  return cleaned ? cleaned : undefined
}

function cleanList(values: string[] | undefined): string[] | undefined {
  const cleaned = values?.map(cleanString).filter(Boolean)
  return cleaned && cleaned.length > 0 ? cleaned : undefined
}

function cleanEvidence(values: TaskEvidence[] | undefined): TaskEvidence[] | undefined {
  const cleaned = values
    ?.map((evidence) => ({
      type: evidence.type,
      label: evidence.label.trim(),
      ...(cleanOptionalString(evidence.command) ? { command: cleanOptionalString(evidence.command) } : {}),
      ...(cleanOptionalString(evidence.path) ? { path: cleanOptionalString(evidence.path) } : {}),
      ...(cleanOptionalString(evidence.artifactId) ? { artifactId: cleanOptionalString(evidence.artifactId) } : {}),
      ...(evidence.passed !== undefined ? { passed: evidence.passed } : {}),
    }))
    .filter((evidence) => evidence.label)

  return cleaned && cleaned.length > 0 ? cleaned : undefined
}

function normalizeHandoff(handoff: AgentHandoffToolInput): AgentHandoffToolInput {
  return {
    ...(cleanOptionalString(handoff.suggestedToAgentId) ? { suggestedToAgentId: cleanOptionalString(handoff.suggestedToAgentId) } : {}),
    ...(cleanOptionalString(handoff.suggestedToAgentMention)
      ? { suggestedToAgentMention: cleanOptionalString(handoff.suggestedToAgentMention) }
      : {}),
    objective: handoff.objective.trim(),
    summary: handoff.summary.trim(),
    reason: handoff.reason.trim(),
    completed: cleanList(handoff.completed) ?? [],
    pending: cleanList(handoff.pending) ?? [],
    acceptanceCriteria: cleanList(handoff.acceptanceCriteria) ?? [],
    relevantFiles: cleanList(handoff.relevantFiles) ?? [],
    changedFiles: cleanList(handoff.changedFiles) ?? [],
    artifactIds: cleanList(handoff.artifactIds) ?? [],
    evidence: cleanEvidence(handoff.evidence) ?? [],
    requiredCapabilities: cleanList(handoff.requiredCapabilities) ?? [],
    requestedTools: cleanList(handoff.requestedTools) ?? [],
    requestedPermissions: cleanList(handoff.requestedPermissions) ?? [],
    requestedActions: cleanList(handoff.requestedActions) ?? [],
    ...(handoff.agentSuggestedRisk ? { agentSuggestedRisk: handoff.agentSuggestedRisk } : {}),
  }
}

export function normalizeTaskStatusReport(data: ParsedTaskStatusReport): AgentTaskStatusToolReport {
  const blockers = cleanList(data.blockers)
  const completed = cleanList(data.completed)
  const pending = cleanList(data.pending)
  const changedFiles = cleanList(data.changedFiles)
  const artifactIds = cleanList(data.artifactIds)
  const evidence = cleanEvidence(data.evidence)

  return {
    type: data.type,
    summary: data.summary.trim(),
    ...(data.blockerType ? { blockerType: data.blockerType } : {}),
    ...(blockers ? { blockers } : {}),
    ...(completed ? { completed } : {}),
    ...(pending ? { pending } : {}),
    ...(changedFiles ? { changedFiles } : {}),
    ...(artifactIds ? { artifactIds } : {}),
    ...(evidence ? { evidence } : {}),
    ...(data.handoff ? { handoff: normalizeHandoff(data.handoff) } : {}),
  }
}

export function parseTaskStatusReport(value: unknown): AgentTaskStatusToolReport | null {
  const parsed = ReportTaskStatusArgsSchema.safeParse(value)
  return parsed.success ? normalizeTaskStatusReport(parsed.data) : null
}

export function readTaskStatusReportFromToolResult(result: unknown): AgentTaskStatusToolReport | null {
  return readTaskStatusReportFromUnknown(result, 0)
}

export function isTaskStatusReportToolName(toolName: string): boolean {
  return (
    toolName === REPORT_TASK_STATUS_TOOL_NAME ||
    toolName.endsWith(`__${REPORT_TASK_STATUS_TOOL_NAME}`) ||
    toolName.endsWith(`_${REPORT_TASK_STATUS_TOOL_NAME}`)
  )
}

function readTaskStatusReportFromUnknown(value: unknown, depth: number): AgentTaskStatusToolReport | null {
  if (depth > 4) return null
  const direct = parseTaskStatusReport(value)
  if (direct) return direct

  if (typeof value === 'string') {
    return readTaskStatusReportFromJsonText(value, depth + 1)
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const parsed = readTaskStatusReportFromUnknown(item, depth + 1)
      if (parsed) return parsed
    }
    return null
  }

  if (value === null || typeof value !== 'object') return null
  for (const key of ['value', 'result', 'content', 'data', 'output']) {
    const parsed = readTaskStatusReportFromUnknown((value as Record<string, unknown>)[key], depth + 1)
    if (parsed) return parsed
  }
  return null
}

function readTaskStatusReportFromJsonText(text: string, depth: number): AgentTaskStatusToolReport | null {
  try {
    return readTaskStatusReportFromUnknown(JSON.parse(text), depth)
  } catch {
    return null
  }
}
