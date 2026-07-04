import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getPaacFollowUpProgram: vi.fn(),
}))

vi.mock('@/server/paac-follow-up-program', () => service)

import { GET } from './route'

beforeEach(() => {
  service.getPaacFollowUpProgram.mockReset()
})

describe('/api/paac/follow-up-program', () => {
  it('returns the follow-up program summary', async () => {
    service.getPaacFollowUpProgram.mockReturnValue({
      generatedAt: '2026-06-30',
      status: 'warn',
      current: 'ready',
      tracks: [],
      controls: [],
      evidence: [],
    })

    const response = await GET()
    const body = (await response.json()) as { current: string }

    expect(response.status).toBe(200)
    expect(body.current).toBe('ready')
  })
})
