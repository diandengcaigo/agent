import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  activateProfile: vi.fn(),
  ProfileServiceError: class ProfileServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'PROFILE_NOT_FOUND',
    ) {
      super(message)
      this.name = 'ProfileServiceError'
    }
  },
}))

vi.mock('@/server/profile-service', () => service)

import { POST } from './route'

function ctx(id = 'pf_1') {
  return { params: Promise.resolve({ id }) }
}

describe('/api/profiles/:id/activate', () => {
  it('returns 404 when the profile is missing', async () => {
    service.activateProfile.mockRejectedValueOnce(
      new service.ProfileServiceError('Profile not found: pf_missing', 'PROFILE_NOT_FOUND'),
    )

    const response = await POST(new Request('http://localhost/api/profiles/pf_missing/activate', { method: 'POST' }), ctx('pf_missing'))

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Profile not found: pf_missing' })
  })

  it('returns the activated profile', async () => {
    service.activateProfile.mockResolvedValueOnce({
      id: 'pf_1',
      name: 'Default',
      description: '',
      config: {},
      isActive: true,
      createdAt: 1_700_000_000_000,
    })

    const response = await POST(new Request('http://localhost/api/profiles/pf_1/activate', { method: 'POST' }), ctx())

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      id: 'pf_1',
      name: 'Default',
      isActive: true,
    })
  })
})
