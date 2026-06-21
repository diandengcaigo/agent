import { describe, expect, it } from 'vitest'

import {
  materializeHandoffRequest,
  normalizeRemediationPlanItem,
  resolveBlockedReport,
} from './agent-runner'

describe('AgentRunner native handoff helpers', () => {
  it('maps user input blockers to waiting_input', () => {
    expect(resolveBlockedReport('user_input')).toEqual({ action: 'transition', state: 'waiting_input' })
  })

  it('maps approval blockers to waiting_approval', () => {
    expect(resolveBlockedReport('approval')).toEqual({ action: 'transition', state: 'waiting_approval' })
  })

  it('asks orchestrator to replan missing capability blockers', () => {
    expect(resolveBlockedReport('missing_capability')).toEqual({ action: 'replan' })
  })

  it('maps unrecoverable blockers to failed', () => {
    expect(resolveBlockedReport('unrecoverable')).toEqual({
      action: 'fail',
      reason: 'Task reported unrecoverable blocker',
    })
  })

  it('materializes model handoff input with scheduler-owned fields', () => {
    const { request, targetResolution, registryUnknowns } = materializeHandoffRequest(
      {
        suggestedToAgentMention: '@Reviewer',
        objective: 'Review implementation',
        summary: 'Ready for review',
        reason: 'Implementation boundary complete',
        completed: ['Implemented'],
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        relevantFiles: ['src/button.tsx'],
        changedFiles: ['src/button.tsx'],
        artifactIds: [],
        evidence: [],
        requiredCapabilities: ['code_review'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        requestedActions: [],
      },
      childTaskContextFixture(),
    )

    expect(targetResolution).toEqual({ status: 'resolved', agentId: 'ag_reviewer' })
    expect(registryUnknowns).toEqual({ capabilities: [], tools: [], permissions: [], actions: [] })
    expect(request.id).toMatch(/^hr_/)
    expect(request.sourceTaskId).toBe('task_1')
    expect(request.requestKey).toMatch(/^handoff:/)
    expect(request.handoffDepth).toBe(1)
  })

  it('resolves handoff target mentions that include the agent id in parentheses', () => {
    const { request, targetResolution } = materializeHandoffRequest(
      {
        suggestedToAgentMention: '@Reviewer (ag_reviewer)',
        objective: 'Review implementation',
        summary: 'Ready for review',
        reason: 'Implementation boundary complete',
        completed: ['Implemented'],
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        relevantFiles: ['src/button.tsx'],
        changedFiles: ['src/button.tsx'],
        artifactIds: [],
        evidence: [],
        requiredCapabilities: ['code_review'],
        requestedTools: ['fs_read'],
        requestedPermissions: ['workspace_read'],
        requestedActions: [],
      },
      childTaskContextFixture(),
    )

    expect(targetResolution).toEqual({ status: 'resolved', agentId: 'ag_reviewer' })
    expect(request.suggestedToAgentId).toBe('ag_reviewer')
  })

  it('keeps unknown registry values visible for risk classification', () => {
    const { request, registryUnknowns } = materializeHandoffRequest(
      {
        suggestedToAgentId: 'ag_reviewer',
        objective: 'Review implementation',
        summary: 'Ready for review',
        reason: 'Implementation boundary complete',
        completed: ['Implemented'],
        pending: ['Review'],
        acceptanceCriteria: ['No blockers'],
        relevantFiles: [],
        changedFiles: [],
        artifactIds: [],
        evidence: [],
        requiredCapabilities: ['not_registered'],
        requestedTools: ['unknown_tool'],
        requestedPermissions: ['workspace_read'],
        requestedActions: ['unknown_action'],
      },
      childTaskContextFixture(),
    )

    expect(request.requiredCapabilities).toEqual([])
    expect(registryUnknowns).toEqual({
      capabilities: ['not_registered'],
      tools: ['unknown_tool'],
      permissions: [],
      actions: ['unknown_action'],
    })
  })

  it('downgrades read-only remediation plans away from project/build gates', () => {
    expect(
      normalizeRemediationPlanItem({
        id: 't2',
        agentId: 'ag_reviewer',
        task:
          'Inspect the workspace and summarize why the missing_tool blocker happened. Do not modify files.',
        taskKind: 'code',
        expectedOutputs: [{ id: 'project', type: 'project', required: true }],
        requiredCommands: [{ command: 'pnpm build' }],
        targetPaths: ['.'],
        expectedWorkspaceChanges: ['No workspace changes expected'],
        requiredEvidence: ['build passes'],
        acceptanceCriteria: ['Summarize the blocker cause'],
      }),
    ).toEqual({
      id: 't2',
      agentId: 'ag_reviewer',
      task:
        'Inspect the workspace and summarize why the missing_tool blocker happened. Do not modify files.',
      taskKind: 'analysis',
      targetPaths: ['.'],
      acceptanceCriteria: ['Summarize the blocker cause'],
    })
  })
})

function childTaskContextFixture() {
  return {
    conversationId: 'conv_1',
    parentRunId: 'run_parent',
    childRunId: 'run_child',
    taskId: 'task_1',
    agentId: 'ag_builder',
    lineage: [],
    handoffDepth: 0,
    workspaceId: 'ws_1',
    currentBlockers: [],
    autoDispatchEnabled: true,
    allowedAutoDispatchKinds: ['read_only' as const],
    maxHandoffDepth: 3,
    agents: [
      { id: 'ag_builder', name: 'Builder', isOrchestrator: false, capabilities: ['code_write'], toolNames: [] },
      { id: 'ag_reviewer', name: 'Reviewer', isOrchestrator: false, capabilities: ['code_review'], toolNames: ['fs_read'] },
      { id: 'ag_orchestrator', name: 'Orchestrator', isOrchestrator: true, capabilities: [], toolNames: [] },
    ],
  }
}
