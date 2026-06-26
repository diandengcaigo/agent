import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  listProjectEvents: vi.fn(),
}))

vi.mock('@/server/paac-event-service', () => service)

import { GET } from './route'

describe('/api/projects/[id]/events', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists project events', async () => {
    service.listProjectEvents.mockResolvedValue([{ id: 'pevt_1', type: 'project.created' }])

    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ id: 'prj_1' }) })

    expect(response.status).toBe(200)
    expect(service.listProjectEvents).toHaveBeenCalledWith('prj_1')
    expect(await response.json()).toEqual({ events: [{ id: 'pevt_1', type: 'project.created' }] })
  })
})
