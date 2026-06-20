import {
  normalizeTaskStatusReport,
  REPORT_TASK_STATUS_TOOL_NAME,
  ReportTaskStatusArgsSchema,
} from '@/server/task-status-report'

import type { ToolDef } from './types'

export const reportTaskStatusTool: ToolDef = {
  name: REPORT_TASK_STATUS_TOOL_NAME,
  description:
    'Report non-final progress for the current AgentHub sub-task. Use progress for visible milestones, blocked for blockers, and handoff_requested when explicitly handing remaining work to an @mentioned agent. Do not use this for final completion; use report_task_result at the end.',
  parameters: {
    type: 'object',
    required: ['type', 'summary'],
    properties: {
      type: {
        type: 'string',
        enum: ['progress', 'blocked', 'handoff_requested'],
      },
      summary: { type: 'string' },
      blockerType: {
        type: 'string',
        enum: [
          'dependency',
          'user_input',
          'approval',
          'missing_capability',
          'missing_tool',
          'external_condition',
          'unrecoverable',
        ],
      },
      blockers: { type: 'array', items: { type: 'string' } },
      completed: { type: 'array', items: { type: 'string' } },
      pending: { type: 'array', items: { type: 'string' } },
      changedFiles: { type: 'array', items: { type: 'string' } },
      artifactIds: { type: 'array', items: { type: 'string' } },
      evidence: {
        type: 'array',
        items: {
          type: 'object',
          required: ['type', 'label'],
          properties: {
            type: { type: 'string', enum: ['command', 'file', 'artifact', 'note'] },
            label: { type: 'string' },
            command: { type: 'string' },
            path: { type: 'string' },
            artifactId: { type: 'string' },
            passed: { type: 'boolean' },
          },
        },
      },
      handoff: {
        type: 'object',
        required: ['objective', 'summary', 'reason', 'completed', 'pending', 'acceptanceCriteria'],
        properties: {
          suggestedToAgentId: { type: ['string', 'null'] },
          suggestedToAgentMention: { type: 'string' },
          objective: { type: 'string' },
          summary: { type: 'string' },
          reason: { type: 'string' },
          completed: { type: 'array', items: { type: 'string' } },
          pending: { type: 'array', items: { type: 'string' } },
          acceptanceCriteria: { type: 'array', items: { type: 'string' } },
          relevantFiles: { type: 'array', items: { type: 'string' } },
          changedFiles: { type: 'array', items: { type: 'string' } },
          artifactIds: { type: 'array', items: { type: 'string' } },
          evidence: { type: 'array', items: { type: 'object' } },
          requiredCapabilities: { type: 'array', items: { type: 'string' } },
          requestedTools: { type: 'array', items: { type: 'string' } },
          requestedPermissions: { type: 'array', items: { type: 'string' } },
          requestedActions: { type: 'array', items: { type: 'string' } },
          agentSuggestedRisk: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
      },
    },
  },
  async handler(args) {
    const parsed = ReportTaskStatusArgsSchema.safeParse(args)
    if (!parsed.success) {
      return { ok: false, error: `Invalid task status report: ${parsed.error.message}` }
    }
    return { ok: true, value: normalizeTaskStatusReport(parsed.data) }
  },
}
