import { describe, expect, it } from 'vitest'

import { summarizeCapacityHarness } from './capacity-harness'

describe('summarizeCapacityHarness', () => {
  it('reports a pass state for a light local snapshot', () => {
    const summary = summarizeCapacityHarness({
      conversations: 3,
      messages: 24,
      agentRuns: 5,
      projects: 2,
      projectTasks: 6,
      projectEvents: 12,
      attachments: 2,
      maxMessagesPerConversation: 12,
      maxAgentRunsPerConversation: 3,
      maxTasksPerProject: 4,
      maxProjectEventsPerProject: 8,
      maxAttachmentsPerConversation: 1,
    })

    expect(summary.loadScore).toBeLessThan(100)
    expect(summary.metrics.every((metric) => metric.status === 'pass' || metric.status === 'warn')).toBe(true)
    expect(summary.scenarios).toHaveLength(4)
  })

  it('flags dense snapshots as over capacity', () => {
    const summary = summarizeCapacityHarness({
      conversations: 600,
      messages: 30_000,
      agentRuns: 5_000,
      projects: 220,
      projectTasks: 2_000,
      projectEvents: 12_000,
      attachments: 900,
      maxMessagesPerConversation: 2_500,
      maxAgentRunsPerConversation: 300,
      maxTasksPerProject: 500,
      maxProjectEventsPerProject: 1_500,
      maxAttachmentsPerConversation: 300,
    })

    expect(summary.metrics.some((metric) => metric.status === 'fail')).toBe(true)
    expect(summary.loadScore).toBe(100)
  })
})
