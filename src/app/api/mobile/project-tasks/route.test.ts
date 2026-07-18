import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  requireMobileAuth: vi.fn(),
}))

const service = vi.hoisted(() => ({
  getMobileProjectTasks: vi.fn(),
}))

vi.mock('@/server/mobile-auth', () => auth)
vi.mock('@/server/mobile-service', () => service)

import { GET } from './route'

function request() {
  return new NextRequest('http://localhost/api/mobile/project-tasks', { method: 'GET' })
}

describe('/api/mobile/project-tasks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns project task snapshot for an authorized companion device', async () => {
    auth.requireMobileAuth.mockReturnValueOnce(null)
    service.getMobileProjectTasks.mockResolvedValueOnce({
      projects: [{ id: 'prj_1', name: 'Project 1', status: 'EXECUTING', updatedAt: 1, taskCounts: {} }],
      tasks: [{ id: 'task_1', projectId: 'prj_1', projectName: 'Project 1', title: 'Ship', status: 'RUNNING' }],
    })

    const response = await GET(request())

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      projects: [{ id: 'prj_1', name: 'Project 1' }],
      tasks: [{ id: 'task_1', status: 'RUNNING' }],
    })
  })

  it('returns auth errors before reading project tasks', async () => {
    const authResponse = new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
    auth.requireMobileAuth.mockReturnValueOnce(authResponse)

    const response = await GET(request())

    expect(response.status).toBe(401)
    expect(service.getMobileProjectTasks).not.toHaveBeenCalled()
  })
})
