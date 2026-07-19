import { describe, expect, it } from 'vitest'

import { AutopilotActionGateSnapshotSchema, type AutopilotTriageSnapshot } from '@/shared/roadmap-domain-contracts'

import { getAutopilotActionGateSnapshot } from './autopilot-action-gate-service'

describe('autopilot-action-gate-service', () => {
  it('maps project recovery strategies to human approval gates', async () => {
    const gate = AutopilotActionGateSnapshotSchema.parse(await getAutopilotActionGateSnapshot({
      generatedAt: 1,
      summary: { issues: 2, lowRisk: 0, mediumRisk: 2, highRisk: 0, manualReview: 0, automaticEligible: 2 },
      issues: [
        {
          id: 'project-task:ptsk_failed:failed',
          source: 'project_task',
          sourceId: 'ptsk_failed',
          projectId: 'prj_1',
          title: 'Failed task',
          classification: 'failed_task',
          risk: 'medium',
          strategy: 'requeue_task',
          evidence: [{ kind: 'event', id: 'ptsk_failed', label: 'Failed project task' }],
          nextAction: 'Review task evidence.',
          createdAt: 1,
        },
        {
          id: 'project-task:ptsk_expired:expired-lease',
          source: 'project_task',
          sourceId: 'ptsk_expired',
          projectId: 'prj_1',
          title: 'Expired lease task',
          classification: 'expired_lease',
          risk: 'medium',
          strategy: 'release_lease',
          evidence: [{ kind: 'event', id: 'ptsk_expired', label: 'Expired project task lease' }],
          nextAction: 'Release expired lease.',
          createdAt: 1,
        },
      ],
    } satisfies AutopilotTriageSnapshot))

    expect(gate.summary).toMatchObject({ candidates: 2, requiresApproval: 2, blocked: 0 })
    expect(gate.candidates.map((candidate) => candidate.action)).toEqual([
      'requeue_failed_tasks',
      'release_expired_leases',
    ])
    expect(gate.candidates.every((candidate) => candidate.targetEndpoint === '/api/projects/prj_1/recovery')).toBe(true)
  })

  it('blocks run retry until an idempotent retry endpoint exists', async () => {
    const gate = AutopilotActionGateSnapshotSchema.parse(await getAutopilotActionGateSnapshot({
      generatedAt: 1,
      summary: { issues: 1, lowRisk: 0, mediumRisk: 1, highRisk: 0, manualReview: 0, automaticEligible: 1 },
      issues: [
        {
          id: 'agent-run:run_1:failed',
          source: 'agent_run',
          sourceId: 'run_1',
          projectId: null,
          title: 'Agent run failed',
          classification: 'failed_run',
          risk: 'medium',
          strategy: 'retry_run',
          evidence: [{ kind: 'run', id: 'run_1', label: 'failed' }],
          nextAction: 'Inspect the run error.',
          createdAt: 1,
        },
      ],
    } satisfies AutopilotTriageSnapshot))

    expect(gate.summary).toMatchObject({ candidates: 1, blocked: 1 })
    expect(gate.candidates[0]).toMatchObject({
      action: 'retry_run',
      gateDecision: 'blocked',
      sideEffect: 'run_retry',
      targetEndpoint: null,
    })
  })
})
