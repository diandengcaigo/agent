import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const dbMocks = vi.hoisted(() => ({
  delete: vi.fn(),
  returning: vi.fn(),
  where: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    delete: dbMocks.delete,
  },
  schema: {
    agentSkills: {},
  },
}))

import { DELETE } from './route'

describe('/api/agent-skills', () => {
  it('returns 400 when id is missing', async () => {
    const response = await DELETE(
      new Request('http://localhost/api/agent-skills', { method: 'DELETE' }) as unknown as NextRequest,
    )
    expect(response.status).toBe(400)
  })

  it('returns 404 when the skill is missing', async () => {
    dbMocks.delete.mockReturnValue({ where: dbMocks.where })
    dbMocks.where.mockReturnValue({ returning: async () => [] })

    const response = await DELETE(
      new Request('http://localhost/api/agent-skills?id=skill_missing', { method: 'DELETE' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Agent skill not found: skill_missing' })
  })

  it('returns 200 when the skill is deleted', async () => {
    dbMocks.delete.mockReturnValue({ where: dbMocks.where })
    dbMocks.where.mockReturnValue({ returning: async () => [{ id: 'skill_1' }] })

    const response = await DELETE(
      new Request('http://localhost/api/agent-skills?id=skill_1', { method: 'DELETE' }) as unknown as NextRequest,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true })
  })
})
