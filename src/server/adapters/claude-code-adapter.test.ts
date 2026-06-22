import { describe, expect, it } from 'vitest'

import { filterAgentHubMcpToolsForRun } from './claude-code-adapter'

const allTools = [
  { name: 'plan_tasks' },
  { name: 'ask_user' },
  { name: 'fs_list' },
  { name: 'read_artifact' },
  { name: 'write_artifact' },
  { name: 'deploy_artifact' },
  { name: 'deploy_workspace' },
  { name: 'report_task_result' },
]

describe('ClaudeCodeAdapter AgentHub MCP tool filtering', () => {
  it('exposes only explicitly configured AgentHub tools during normal execution', () => {
    const filtered = filterAgentHubMcpToolsForRun(
      ['read_artifact', 'report_task_result'],
      allTools,
    )

    expect(filtered.map((tool) => tool.name)).toEqual(['read_artifact', 'report_task_result'])
  })

  it('exposes no AgentHub MCP tools when the agent has no configured toolNames', () => {
    const filtered = filterAgentHubMcpToolsForRun([], allTools)

    expect(filtered).toEqual([])
  })

  it('limits the orchestrator plan stage to planning-safe tools', () => {
    const filtered = filterAgentHubMcpToolsForRun(
      ['plan_tasks', 'write_artifact', 'deploy_artifact', 'ask_user', 'read_artifact'],
      allTools,
    )

    expect(filtered.map((tool) => tool.name)).toEqual([
      'plan_tasks',
      'ask_user',
      'fs_list',
      'read_artifact',
    ])
  })
})
