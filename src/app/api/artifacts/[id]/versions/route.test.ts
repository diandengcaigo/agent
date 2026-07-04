import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const dbMocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findMany: vi.fn(),
}))

const service = vi.hoisted(() => ({
  ArtifactVersionError: class ArtifactVersionError extends Error {
    constructor(
      message: string,
      public readonly code: 'ARTIFACT_PARENT_NOT_FOUND' | 'ARTIFACT_INVALID_CONTENT',
    ) {
      super(message)
      this.name = 'ArtifactVersionError'
    }
  },
  createArtifactVersion: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      artifacts: {
        findFirst: dbMocks.findFirst,
        findMany: dbMocks.findMany,
      },
    },
    schema: {
      artifacts: {},
    },
  },
  schema: {
    artifacts: {},
  },
}))

vi.mock('@/server/artifact-service', () => service)

import { POST } from './route'

function request(body: unknown) {
  return new Request('http://localhost/api/artifacts/art_1/versions', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/artifacts/:id/versions', () => {
  it('returns 404 when the parent artifact is missing', async () => {
    service.createArtifactVersion.mockRejectedValueOnce(
      new service.ArtifactVersionError('Artifact not found: art_missing', 'ARTIFACT_PARENT_NOT_FOUND'),
    )

    const response = await POST(request({ content: {} }), {
      params: Promise.resolve({ id: 'art_missing' }),
    })

    expect(response.status).toBe(404)
  })

  it('returns 400 when the content is invalid', async () => {
    service.createArtifactVersion.mockRejectedValueOnce(
      new service.ArtifactVersionError('Invalid content for type web_app', 'ARTIFACT_INVALID_CONTENT'),
    )

    const response = await POST(request({ content: {} }), {
      params: Promise.resolve({ id: 'art_1' }),
    })

    expect(response.status).toBe(400)
  })
})
