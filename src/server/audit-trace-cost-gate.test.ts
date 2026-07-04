import { describe, expect, it } from 'vitest'

import { summarizeAuditTraceCostGate } from './audit-trace-cost-gate'

describe('audit-trace-cost-gate', () => {
  it('summarizes audit, trace, and cost readiness from usage signals', () => {
    const gate = summarizeAuditTraceCostGate(
      {
        today: {
          inputTokens: 10,
          outputTokens: 20,
          cacheReadTokens: 0,
          cacheCreationTokens: 0,
          totalTokens: 30,
          runs: 1,
        },
        week: {
          inputTokens: 10,
          outputTokens: 20,
          cacheReadTokens: 0,
          cacheCreationTokens: 0,
          totalTokens: 30,
          runs: 1,
        },
        allTime: {
          inputTokens: 100,
          outputTokens: 200,
          cacheReadTokens: 10,
          cacheCreationTokens: 5,
          totalTokens: 315,
          runs: 4,
        },
        topConversations: [
          { id: 'conv-1', title: 'Conversation 1', totalTokens: 300, runs: 3, updatedAt: 1 },
        ],
        byAgent: [{ agentId: 'agent-1', name: 'Agent 1', totalTokens: 300, runs: 3 }],
        byModel: [{ model: 'model-1', totalTokens: 300, runs: 3 }],
      },
      'Operator audit view grouped by conversation, agent, and task. Conversation Agent Event type Task id',
      'Usage trace Open audit Today tokens Top conversations',
    )

    expect(gate.totalSignals).toBe(4)
    expect(gate.passedSignals).toBeGreaterThan(0)
    expect(gate.estimatedTraceCostMicros).toBeGreaterThan(0)
    expect(gate.checks.some((check) => check.id === 'audit-visibility')).toBe(true)
  })
})
