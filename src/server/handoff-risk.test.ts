import { describe, expect, it } from 'vitest'

import {
  buildDispatchKey,
  buildRequestKey,
  classifyHandoffRisk,
} from './handoff-risk'
import type { AgentHandoffRequest } from '@/shared/types'

function request(overrides: Partial<AgentHandoffRequest> = {}): AgentHandoffRequest {
  return {
    id: 'hr_1',
    sourceTaskId: 't1',
    parentRunId: 'run_parent',
    fromAgentId: 'ag_frontend',
    suggestedToAgentId: 'ag_reviewer',
    suggestedToAgentMention: '@Reviewer',
    objective: 'Review implementation',
    summary: 'Frontend implementation is ready for review.',
    reason: 'Implementation boundary complete.',
    completed: ['Implemented button state'],
    pending: ['Review visual consistency'],
    acceptanceCriteria: ['No blocking review findings'],
    relevantFiles: ['src/components/button.tsx'],
    changedFiles: ['src/components/button.tsx'],
    artifactIds: [],
    evidence: [{ type: 'command', label: 'typecheck', command: 'pnpm typecheck', passed: true }],
    requiredCapabilities: ['code_review'],
    requestedTools: ['fs_read'],
    requestedPermissions: ['workspace_read'],
    requestedActions: [],
    lineage: ['t1'],
    handoffDepth: 1,
    requestKey: '',
    ...overrides,
  }
}

describe('handoff-risk', () => {
  it('builds stable request keys from original handoff fields', () => {
    const a = request()
    const b = request({ pending: ['  Review visual consistency  '] })
    expect(buildRequestKey(a)).toBe(buildRequestKey(b))
  })

  it('builds dispatch keys from edited final content', () => {
    const key = buildDispatchKey(request(), {
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review visual consistency'],
      acceptanceCriteria: ['No blocking review findings'],
    })
    expect(key).toContain('handoff:')
  })

  it('scopes dispatch keys by parent run', () => {
    const draft = {
      resolvedToAgentId: 'ag_reviewer',
      pending: ['Review visual consistency'],
      acceptanceCriteria: ['No blocking review findings'],
    }
    expect(buildDispatchKey(request({ parentRunId: 'run_a' }), draft)).not.toBe(
      buildDispatchKey(request({ parentRunId: 'run_b' }), draft),
    )
  })

  it('classifies external publish as high risk', () => {
    const result = classifyHandoffRisk(
      request({ requestedPermissions: ['external_publish'] }),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] },
    )
    expect(result.systemRiskLevel).toBe('high')
    expect(result.decision).toBe('pending_approval')
  })

  it.each(['database_migration', 'external_publish'])(
    'classifies requested action %s as high risk',
    (action) => {
      const result = classifyHandoffRisk(
        request({ requestedActions: [action] }),
        { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] },
      )

      expect(result.systemRiskLevel).toBe('high')
      expect(result.decision).toBe('pending_approval')
      expect(result.systemRiskReasons).toContainEqual(
        expect.objectContaining({ code: `action.${action}`, weight: 5 }),
      )
    },
  )

  it('classifies bash requests as medium risk and requires approval', () => {
    const result = classifyHandoffRisk(
      request({ requestedTools: ['bash'] }),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] },
    )

    expect(result.systemRiskLevel).toBe('medium')
    expect(result.decision).toBe('pending_approval')
    expect(result.systemRiskReasons).toContainEqual(
      expect.objectContaining({ code: 'tool.bash', weight: 2 }),
    )
  })

  it('classifies workspace write permission as medium risk and requires approval', () => {
    const result = classifyHandoffRisk(
      request({ requestedPermissions: ['workspace_write'] }),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'] },
    )

    expect(result.systemRiskLevel).toBe('medium')
    expect(result.decision).toBe('pending_approval')
    expect(result.systemRiskReasons).toContainEqual(
      expect.objectContaining({ code: 'permission.workspace_write', weight: 2 }),
    )
  })

  it('classifies read-only review as low risk but respects feature flag', () => {
    const result = classifyHandoffRisk(request(), {
      autoDispatchEnabled: false,
      allowedAutoDispatchKinds: ['read_only'],
    })
    expect(result.systemRiskLevel).toBe('low')
    expect(result.decision).toBe('pending_approval')
  })

  it('adds unknown registry values to risk reasons', () => {
    const result = classifyHandoffRisk(request(), {
      autoDispatchEnabled: true,
      allowedAutoDispatchKinds: ['read_only'],
      unknownRegistryValues: ['front-end'],
    })

    expect(result.systemRiskReasons).toContainEqual(
      expect.objectContaining({ code: 'unknown_registry_value' }),
    )
    expect(result.decision).toBe('pending_approval')
  })

  it('requires approval when handoff depth reaches the configured maximum', () => {
    const result = classifyHandoffRisk(
      request({ handoffDepth: 3 }),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'], maxHandoffDepth: 3 },
    )

    expect(result.systemRiskLevel).toBe('high')
    expect(result.decision).toBe('pending_approval')
    expect(result.systemRiskReasons).toContainEqual(
      expect.objectContaining({ code: 'handoff_depth', weight: 5 }),
    )
  })

  it('requires approval for duplicate handoff requests', () => {
    const result = classifyHandoffRisk(
      request(),
      { autoDispatchEnabled: true, allowedAutoDispatchKinds: ['read_only'], duplicateRequest: true },
    )

    expect(result.systemRiskLevel).toBe('medium')
    expect(result.decision).toBe('pending_approval')
    expect(result.systemRiskReasons).toContainEqual(
      expect.objectContaining({ code: 'duplicate_handoff', weight: 4 }),
    )
  })
})
