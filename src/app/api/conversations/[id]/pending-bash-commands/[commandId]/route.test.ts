import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const store = vi.hoisted(() => ({
  PendingBashCommandError: class PendingBashCommandError extends Error {
    constructor(message: string, public readonly code: 'PENDING_BASH_COMMAND_NOT_FOUND') {
      super(message)
      this.name = 'PendingBashCommandError'
    }
  },
  pendingBashCommands: {
    approve: vi.fn(),
    reject: vi.fn(),
    get: vi.fn(),
  },
}))

vi.mock('@/server/pending-bash-commands', () => store)

import { POST } from './route'

function request(action: 'approve' | 'reject') {
  return new Request('http://localhost/api/conversations/conv_1/pending-bash-commands/cmd_1', {
    method: 'POST',
    body: JSON.stringify({ action }),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-bash-commands/:commandId', () => {
  it('returns 404 when the command is missing', async () => {
    store.pendingBashCommands.approve.mockImplementationOnce(() => {
      throw new store.PendingBashCommandError('Pending bash command not found', 'PENDING_BASH_COMMAND_NOT_FOUND')
    })

    const response = await POST(request('approve'), {
      params: Promise.resolve({ id: 'conv_1', commandId: 'cmd_missing' }),
    })

    expect(response.status).toBe(404)
  })
})
