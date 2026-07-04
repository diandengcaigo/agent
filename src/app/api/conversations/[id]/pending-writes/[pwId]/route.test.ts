import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const store = vi.hoisted(() => ({
  PendingWriteError: class PendingWriteError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'PENDING_WRITE_NOT_FOUND'
        | 'PENDING_WRITE_APPLY_FAILED',
    ) {
      super(message)
      this.name = 'PendingWriteError'
    }
  },
  pendingWrites: {
    approve: vi.fn(),
    reject: vi.fn(),
  },
}))

vi.mock('@/server/pending-writes', () => store)

import { POST } from './route'

function request(action: 'approve' | 'reject') {
  return new Request('http://localhost/api/conversations/conv_1/pending-writes/w_1', {
    method: 'POST',
    body: JSON.stringify({ action }),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-writes/:pwId', () => {
  it('returns 404 when the write is missing', async () => {
    store.pendingWrites.approve.mockImplementationOnce(() => {
      throw new store.PendingWriteError('Pending write not found', 'PENDING_WRITE_NOT_FOUND')
    })

    const response = await POST(request('approve'), {
      params: Promise.resolve({ id: 'conv_1', pwId: 'w_missing' }),
    })

    expect(response.status).toBe(404)
  })

  it('returns 500 when approval fails after validation', async () => {
    store.pendingWrites.approve.mockImplementationOnce(() => {
      throw new store.PendingWriteError(
        'Failed to apply pending write: disk full',
        'PENDING_WRITE_APPLY_FAILED',
      )
    })

    const response = await POST(request('approve'), {
      params: Promise.resolve({ id: 'conv_1', pwId: 'w_1' }),
    })

    expect(response.status).toBe(500)
  })
})
