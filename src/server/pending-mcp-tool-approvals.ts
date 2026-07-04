import type { PendingMcpToolApproval } from '@/shared/types'

import { eventBus } from './event-bus'
import { newPendingMcpToolApprovalId } from './ids'

export class PendingMcpToolApprovalError extends Error {
  constructor(
    message: string,
    public readonly code: 'PENDING_MCP_TOOL_APPROVAL_NOT_FOUND',
  ) {
    super(message)
    this.name = 'PendingMcpToolApprovalError'
  }
}

interface PendingEntry {
  approval: PendingMcpToolApproval
  resolver: ((decision: { approved: boolean }) => void) | null
}

class PendingMcpToolApprovalsStore {
  private pending = new Map<string, PendingEntry>()
  private approvedKeys = new Set<string>()

  register(args: {
    conversationId: string
    agentId: string
    runId: string
    serverName: string
    toolName: string
    exportedToolName: string
    args: unknown
  }): PendingMcpToolApproval {
    const approval: PendingMcpToolApproval = {
      id: newPendingMcpToolApprovalId(),
      conversationId: args.conversationId,
      agentId: args.agentId,
      runId: args.runId,
      serverName: args.serverName,
      toolName: args.toolName,
      exportedToolName: args.exportedToolName,
      args: args.args,
      createdAt: Date.now(),
    }
    this.pending.set(approval.id, { approval, resolver: null })
    eventBus.publish({
      type: 'mcp_tool_approval.pending',
      conversationId: args.conversationId,
      timestamp: approval.createdAt,
      pendingApproval: approval,
    })
    return approval
  }

  attachResolver(id: string, resolver: (decision: { approved: boolean }) => void): void {
    const entry = this.pending.get(id)
    if (entry) entry.resolver = resolver
  }

  get(id: string): PendingMcpToolApproval | undefined {
    return this.pending.get(id)?.approval
  }

  listByConversation(conversationId: string): PendingMcpToolApproval[] {
    return Array.from(this.pending.values())
      .filter((entry) => entry.approval.conversationId === conversationId)
      .map((entry) => entry.approval)
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  isApproved(conversationId: string, serverName: string, toolName: string): boolean {
    return this.approvedKeys.has(approvalKey(conversationId, serverName, toolName))
  }

  async waitForApproval(args: {
    conversationId: string
    agentId: string
    runId: string
    serverName: string
    toolName: string
    exportedToolName: string
    args: unknown
    abortSignal: AbortSignal
  }): Promise<boolean> {
    if (this.isApproved(args.conversationId, args.serverName, args.toolName)) return true
    const pending = this.register(args)
    return new Promise<boolean>((resolve) => {
      this.attachResolver(pending.id, ({ approved }) => resolve(approved))
      const onAbort = () => {
        this.cancel(pending.id)
        resolve(false)
      }
      if (args.abortSignal.aborted) {
        onAbort()
      } else {
        args.abortSignal.addEventListener('abort', onAbort, { once: true })
      }
    })
  }

  approve(id: string): void {
    if (!this.pending.has(id)) {
      throw new PendingMcpToolApprovalError(
        'Pending MCP tool approval not found',
        'PENDING_MCP_TOOL_APPROVAL_NOT_FOUND',
      )
    }
    this.finalize(id, true)
  }

  reject(id: string): void {
    if (!this.pending.has(id)) {
      throw new PendingMcpToolApprovalError(
        'Pending MCP tool approval not found',
        'PENDING_MCP_TOOL_APPROVAL_NOT_FOUND',
      )
    }
    this.finalize(id, false)
  }

  cancel(id: string): void {
    if (!this.pending.has(id)) return
    this.finalize(id, false)
  }

  private finalize(id: string, approved: boolean): void {
    const entry = this.pending.get(id)
    if (!entry) return
    if (approved) {
      this.approvedKeys.add(
        approvalKey(
          entry.approval.conversationId,
          entry.approval.serverName,
          entry.approval.toolName,
        ),
      )
    }
    entry.resolver?.({ approved })
    this.pending.delete(id)
    eventBus.publish({
      type: 'mcp_tool_approval.resolved',
      conversationId: entry.approval.conversationId,
      timestamp: Date.now(),
      pendingId: id,
      approved,
    })
  }
}

function approvalKey(conversationId: string, serverName: string, toolName: string): string {
  return `${conversationId}\u0000${serverName}\u0000${toolName}`
}

const globalForMcpApproval = globalThis as unknown as {
  __agenthubPendingMcpToolApprovals?: PendingMcpToolApprovalsStore
}

export const pendingMcpToolApprovals =
  globalForMcpApproval.__agenthubPendingMcpToolApprovals ?? new PendingMcpToolApprovalsStore()

if (!globalForMcpApproval.__agenthubPendingMcpToolApprovals) {
  globalForMcpApproval.__agenthubPendingMcpToolApprovals = pendingMcpToolApprovals
}
