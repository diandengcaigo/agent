import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  deleteMemory: vi.fn(),
  upsertMemory: vi.fn(),
}))

vi.mock('@/server/project-memory-service', () => ({
  deleteMemory: service.deleteMemory,
  upsertMemory: service.upsertMemory,
}))

import { DELETE } from './route'

describe('/api/project-memories', () => {
  it('returns 400 when id is missing', async () => {
    const response = await DELETE(
      new Request('http://localhost/api/project-memories', { method: 'DELETE' }) as unknown as NextRequest,
    )
    expect(response.status).toBe(400)
  })

  it('returns 404 when the memory is missing', async () => {
    service.deleteMemory.mockRejectedValueOnce(new Error('Project memory not found: mem_missing'))

    const response = await DELETE(
      new Request('http://localhost/api/project-memories?id=mem_missing', { method: 'DELETE' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Project memory not found: mem_missing' })
  })

  it('returns 200 when the memory is deleted', async () => {
    service.deleteMemory.mockResolvedValueOnce({
      id: 'mem_1',
      projectId: 'project_1',
      type: 'decision',
      content: 'Keep the workspace isolated.',
      source: 'user',
      sourceSessionId: null,
      relevanceScore: 1,
      createdAt: 1,
      updatedAt: 1,
    })

    const response = await DELETE(
      new Request('http://localhost/api/project-memories?id=mem_1', { method: 'DELETE' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })
})
