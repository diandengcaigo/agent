import { describe, expect, it } from 'vitest'

import { summarizeAttentionBudget } from './attention-budget'

describe('summarizeAttentionBudget', () => {
  it('treats an empty queue as calm', () => {
    expect(
      summarizeAttentionBudget({
        questions: 0,
        writes: 0,
        handoffs: 0,
        bashCommands: 0,
        mcpApprovals: 0,
      }),
    ).toMatchObject({
      score: 0,
      level: 'calm',
      escalationPath: [],
    })
  })

  it('escalates when questions and writes stack up', () => {
    const snapshot = summarizeAttentionBudget({
      questions: 1,
      writes: 1,
      handoffs: 1,
      bashCommands: 0,
      mcpApprovals: 0,
    })

    expect(snapshot.level).toBe('elevated')
    expect(snapshot.score).toBeGreaterThanOrEqual(4)
    expect(snapshot.escalationPath).toEqual(['当前 Agent', '用户'])
  })

  it('flags critical load when multiple human interruptions accumulate', () => {
    const snapshot = summarizeAttentionBudget({
      questions: 3,
      writes: 2,
      handoffs: 1,
      bashCommands: 1,
      mcpApprovals: 1,
    })

    expect(snapshot.level).toBe('critical')
    expect(snapshot.escalationPath).toEqual(['当前 Agent', '用户', '项目负责人'])
  })
})
