import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  ConversationMismatchError: class ConversationMismatchError extends Error {},
  PendingHandoffNotFoundError: class PendingHandoffNotFoundError extends Error {},
  PendingHandoffVersionConflictError: class PendingHandoffVersionConflictError extends Error {},
  pendingHandoffService: {
    approveAndDispatchPendingHandoff: vi.fn(),
    rejectPendingHandoff: vi.fn(),
  },
}))

const agentRunner = vi.hoisted(() => ({
  enqueueNativeDispatchTask: vi.fn(),
}))

vi.mock('@/server/pending-handoff-service', () => service)
vi.mock('@/server/agent-runner', () => agentRunner)

import { PATCH } from './route'

function request(body: unknown) {
  return new Request('http://localhost/api/conversations/conv_1/pending-handoffs/handoff_1', {
    method: 'PATCH',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-handoffs/:handoffId', () => {
  it('returns 409 for version conflicts', async () => {
    service.pendingHandoffService.approveAndDispatchPendingHandoff.mockRejectedValueOnce(
      new service.PendingHandoffVersionConflictError('Pending handoff version mismatch'),
    )

    const response = await PATCH(
      request({
        action: 'approve',
        version: 1,
        resolvedToAgentId: 'ag_1',
        pending: ['x'],
        acceptanceCriteria: ['y'],
      }),
      { params: Promise.resolve({ id: 'conv_1', handoffId: 'handoff_1' }) },
    )

    expect(response.status).toBe(409)
  })

  it('returns 404 when the handoff is missing', async () => {
    service.pendingHandoffService.rejectPendingHandoff.mockRejectedValueOnce(
      new service.PendingHandoffNotFoundError('Pending handoff not found: handoff_missing'),
    )

    const response = await PATCH(
      request({ action: 'reject', version: 1, rejectionResolution: 'resume_source' }),
      { params: Promise.resolve({ id: 'conv_1', handoffId: 'handoff_missing' }) },
    )

    expect(response.status).toBe(404)
  })
})
