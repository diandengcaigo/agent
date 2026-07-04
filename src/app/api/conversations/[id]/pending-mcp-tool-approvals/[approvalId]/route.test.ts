import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const store = vi.hoisted(() => ({
  PendingMcpToolApprovalError: class PendingMcpToolApprovalError extends Error {
    constructor(message: string, public readonly code: 'PENDING_MCP_TOOL_APPROVAL_NOT_FOUND') {
      super(message)
      this.name = 'PendingMcpToolApprovalError'
    }
  },
  pendingMcpToolApprovals: {
    approve: vi.fn(),
    reject: vi.fn(),
    get: vi.fn(),
  },
}))

vi.mock('@/server/pending-mcp-tool-approvals', () => store)

import { POST } from './route'

function request(action: 'approve' | 'reject') {
  return new Request('http://localhost/api/conversations/conv_1/pending-mcp-tool-approvals/appr_1', {
    method: 'POST',
    body: JSON.stringify({ action }),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-mcp-tool-approvals/:approvalId', () => {
  it('returns 404 when the approval is missing', async () => {
    store.pendingMcpToolApprovals.reject.mockImplementationOnce(() => {
      throw new store.PendingMcpToolApprovalError(
        'Pending MCP tool approval not found',
        'PENDING_MCP_TOOL_APPROVAL_NOT_FOUND',
      )
    })

    const response = await POST(request('reject'), {
      params: Promise.resolve({ id: 'conv_1', approvalId: 'appr_missing' }),
    })

    expect(response.status).toBe(404)
  })
})
