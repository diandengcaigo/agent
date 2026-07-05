import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  replaceAgentLifecycleSubject: vi.fn(),
}))

vi.mock('@/server/agent-lifecycle-service', () => service)

import { POST } from './route'

beforeEach(() => {
  service.replaceAgentLifecycleSubject.mockReset()
})

describe('/api/paac/agent-lifecycle/replace', () => {
  it('creates a replacement lifecycle subject', async () => {
    service.replaceAgentLifecycleSubject.mockResolvedValue({
      source: { id: 'alc_1', status: 'draining' },
      replacement: { id: 'alc_2', status: 'active' },
      stateTransferBundle: { kind: 'agent_lifecycle_state_transfer' },
    })

    const response = await POST(
      new NextRequest('http://localhost/api/paac/agent-lifecycle/replace', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: 'alc_1',
          replacementName: 'Replacement',
          actorId: 'owner-1',
          stateTransferBundle: { cursor: 12 },
        }),
      }),
    )
    const body = (await response.json()) as { replacement: { source: { id: string } } }

    expect(response.status).toBe(200)
    expect(body.replacement.source.id).toBe('alc_1')
    expect(service.replaceAgentLifecycleSubject).toHaveBeenCalledWith(expect.objectContaining({
      subjectId: 'alc_1',
      replacementName: 'Replacement',
      actorId: 'owner-1',
    }))
  })
})

