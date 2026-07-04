import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  deleteArtifact: vi.fn(),
  ArtifactServiceError: class ArtifactServiceError extends Error {
    constructor(message: string, public readonly code: 'ARTIFACT_NOT_FOUND') {
      super(message)
      this.name = 'ArtifactServiceError'
    }
  },
}))

vi.mock('@/server/artifact-service', () => service)

import { DELETE } from './route'

describe('/api/artifacts/:id', () => {
  it('returns 404 when the artifact is missing on delete', async () => {
    service.deleteArtifact.mockRejectedValueOnce(
      new service.ArtifactServiceError('Artifact not found: art_missing', 'ARTIFACT_NOT_FOUND'),
    )

    const response = await DELETE(new Request('http://localhost/api/artifacts/art_missing', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'art_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Artifact not found: art_missing' })
  })

  it('returns 500 for unexpected delete failures', async () => {
    service.deleteArtifact.mockRejectedValueOnce(new Error('db locked'))

    const response = await DELETE(new Request('http://localhost/api/artifacts/art_1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'art_1' }),
    })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'db locked' })
  })
})
