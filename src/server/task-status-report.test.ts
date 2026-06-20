import { describe, expect, it } from 'vitest'

import { normalizeTaskStatusReport, ReportTaskStatusArgsSchema } from './task-status-report'

describe('task-status-report', () => {
  it('normalizes progress reports', () => {
    const parsed = ReportTaskStatusArgsSchema.parse({
      type: 'progress',
      summary: '  Half done  ',
      completed: ['  Read files  '],
    })

    expect(normalizeTaskStatusReport(parsed)).toEqual({
      type: 'progress',
      summary: 'Half done',
      completed: ['Read files'],
    })
  })

  it('requires handoff package for handoff reports', () => {
    const parsed = ReportTaskStatusArgsSchema.safeParse({
      type: 'handoff_requested',
      summary: 'Please review',
    })

    expect(parsed.success).toBe(false)
  })

  it('requires a suggested target for handoff reports', () => {
    const parsed = ReportTaskStatusArgsSchema.safeParse({
      type: 'handoff_requested',
      summary: 'Please review',
      handoff: {
        objective: 'Review the API contract',
        summary: 'The backend contract is ready for review',
        reason: 'Needs downstream validation',
        completed: ['Implemented schema'],
        pending: ['Review schema'],
        acceptanceCriteria: ['Review completed'],
      },
    })

    expect(parsed.success).toBe(false)
  })

  it('accepts blocked with blocker type', () => {
    const parsed = ReportTaskStatusArgsSchema.parse({
      type: 'blocked',
      blockerType: 'user_input',
      summary: 'Need a platform choice',
      blockers: ['Choose iOS or Android'],
    })

    expect(normalizeTaskStatusReport(parsed).blockerType).toBe('user_input')
  })

  it('normalizes handoff action and evidence arrays', () => {
    const parsed = ReportTaskStatusArgsSchema.parse({
      type: 'handoff_requested',
      summary: '  Frontend review needed  ',
      handoff: {
        suggestedToAgentMention: ' @Frontend ',
        objective: '  Wire the task event cards  ',
        summary: '  Backend events are ready  ',
        reason: '  UI surface belongs to frontend  ',
        completed: ['  Added task events  '],
        pending: ['  Render event cards  '],
        acceptanceCriteria: ['  Cards show status  '],
        requestedActions: ['  review_ui  '],
        evidence: [{ type: 'file', label: ' service ', path: ' src/server/task-event-service.ts ' }],
      },
    })

    expect(normalizeTaskStatusReport(parsed)).toEqual({
      type: 'handoff_requested',
      summary: 'Frontend review needed',
      handoff: {
        suggestedToAgentMention: '@Frontend',
        objective: 'Wire the task event cards',
        summary: 'Backend events are ready',
        reason: 'UI surface belongs to frontend',
        completed: ['Added task events'],
        pending: ['Render event cards'],
        acceptanceCriteria: ['Cards show status'],
        relevantFiles: [],
        changedFiles: [],
        artifactIds: [],
        requestedActions: ['review_ui'],
        requestedPermissions: [],
        requestedTools: [],
        requiredCapabilities: [],
        evidence: [{ type: 'file', label: 'service', path: 'src/server/task-event-service.ts' }],
      },
    })
  })
})
