import { describe, expect, it } from 'vitest'

import { pendingMcpToolApprovals } from './pending-mcp-tool-approvals'

describe('pending MCP tool approvals', () => {
  it('remembers approvals per conversation, server, and tool', async () => {
    const conversationId = `conv_${Date.now()}_approval`
    const pending = pendingMcpToolApprovals.register({
      conversationId,
      agentId: 'ag_custom',
      runId: 'run_1',
      serverName: 'docs',
      toolName: 'lookup',
      exportedToolName: 'mcp__docs__lookup',
      args: { q: 'agenthub' },
    })

    const decision = new Promise<{ approved: boolean }>((resolve) => {
      pendingMcpToolApprovals.attachResolver(pending.id, resolve)
    })

    expect(pendingMcpToolApprovals.isApproved(conversationId, 'docs', 'lookup')).toBe(false)
    expect(() => pendingMcpToolApprovals.approve(pending.id)).not.toThrow()
    await expect(decision).resolves.toEqual({ approved: true })
    expect(pendingMcpToolApprovals.isApproved(conversationId, 'docs', 'lookup')).toBe(true)
  })

  it('does not remember rejected approvals', async () => {
    const conversationId = `conv_${Date.now()}_reject`
    const pending = pendingMcpToolApprovals.register({
      conversationId,
      agentId: 'ag_custom',
      runId: 'run_1',
      serverName: 'github',
      toolName: 'write_issue',
      exportedToolName: 'mcp__github__write_issue',
      args: { title: 'Nope' },
    })

    expect(() => pendingMcpToolApprovals.reject(pending.id)).not.toThrow()
    expect(pendingMcpToolApprovals.isApproved(conversationId, 'github', 'write_issue')).toBe(false)
  })

  it('waits for first approval and then auto-approves the same conversation tool', async () => {
    const conversationId = `conv_${Date.now()}_wait`
    const first = pendingMcpToolApprovals.waitForApproval({
      conversationId,
      agentId: 'ag_custom',
      runId: 'run_1',
      serverName: 'postgres',
      toolName: 'query',
      exportedToolName: 'mcp__postgres__query',
      args: { sql: 'select 1' },
      abortSignal: new AbortController().signal,
    })
    const pending = pendingMcpToolApprovals.listByConversation(conversationId)

    expect(pending).toHaveLength(1)
    expect(() => pendingMcpToolApprovals.approve(pending[0].id)).not.toThrow()
    await expect(first).resolves.toBe(true)
    await expect(
      pendingMcpToolApprovals.waitForApproval({
        conversationId,
        agentId: 'ag_custom',
        runId: 'run_2',
        serverName: 'postgres',
        toolName: 'query',
        exportedToolName: 'mcp__postgres__query',
        args: { sql: 'select 2' },
        abortSignal: new AbortController().signal,
      }),
    ).resolves.toBe(true)
    expect(pendingMcpToolApprovals.listByConversation(conversationId)).toEqual([])
  })
})
