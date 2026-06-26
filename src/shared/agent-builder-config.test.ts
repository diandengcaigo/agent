import { describe, expect, it } from 'vitest'

import {
  AVAILABLE_AGENT_TOOLS,
  AGENT_TOOL_META,
  buildAgentPermissionMatrix,
} from './agent-builder-config'

describe('buildAgentPermissionMatrix', () => {
  it('groups configured custom tools into visible permission rows', () => {
    expect(
      buildAgentPermissionMatrix(['fs_read', 'fs_write', 'bash', 'deploy_workspace']).filter(
        (row) => row.enabled,
      ),
    ).toEqual([
      {
        id: 'workspace_read',
        label: 'Workspace read',
        risk: 'low',
        tools: ['fs_read'],
        enabled: true,
      },
      {
        id: 'workspace_write',
        label: 'Workspace write',
        risk: 'medium',
        tools: ['fs_write'],
        enabled: true,
      },
      {
        id: 'command_execute',
        label: 'Command execution',
        risk: 'medium',
        tools: ['bash'],
        enabled: true,
      },
      {
        id: 'external_publish',
        label: 'Publish / deploy',
        risk: 'high',
        tools: ['deploy_workspace'],
        enabled: true,
      },
    ])
  })

  it('keeps disabled rows visible so users can inspect the full boundary', () => {
    const rows = buildAgentPermissionMatrix(['read_artifact'])

    expect(rows.find((row) => row.id === 'artifact_read')).toMatchObject({ enabled: true })
    expect(rows.find((row) => row.id === 'workspace_write')).toMatchObject({
      enabled: false,
      tools: [],
    })
  })

  it('exposes fds_sim as a selectable command-execution tool', () => {
    expect(AVAILABLE_AGENT_TOOLS).toContain('fds_sim')
    expect(AGENT_TOOL_META.fds_sim.label).toBe('FDS 仿真')

    expect(buildAgentPermissionMatrix(['fds_sim']).find((row) => row.id === 'command_execute')).toMatchObject({
      enabled: true,
      tools: ['fds_sim'],
    })
  })
})
