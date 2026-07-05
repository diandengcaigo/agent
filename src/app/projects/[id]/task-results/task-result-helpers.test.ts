import { describe, expect, it } from 'vitest'

import {
  buildRunToolEvidence,
  buildSampleTaskContract,
  buildSampleTaskResultReport,
} from './task-result-helpers'

describe('task-result helpers', () => {
  it('builds a code-task sample contract with verification commands', () => {
    const contract = buildSampleTaskContract({
      id: 'task-1',
      title: 'Ship the workflow shell',
      description: 'Implement the project shell and navigation.',
      kind: 'implementation',
      status: 'READY',
      assigneeAgentId: 'agent-1',
    })

    expect(contract.taskKind).toBe('code')
    expect(contract.acceptanceCriteria).toEqual([
      'Ship the workflow shell is fully complete',
      'Implement the project shell and navigation.',
    ])
    expect(contract.requiredCommands?.map((command) => command.command)).toEqual([
      'pnpm typecheck',
      'pnpm test',
    ])
  })

  it('derives runtime evidence from the task result report', () => {
    const contract = buildSampleTaskContract({
      id: 'task-2',
      title: 'Implement the release gate',
      description: null,
      kind: 'implementation',
      status: 'READY',
      assigneeAgentId: null,
    })
    const report = buildSampleTaskResultReport(contract)
    const evidence = buildRunToolEvidence(report)

    expect(report.status).toBe('complete')
    expect(report.acceptanceResults?.every((result) => result.passed)).toBe(true)
    expect(evidence.commands.map((command) => command.command)).toContain('pnpm test')
  })
})
