import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  listDeployCandidates: vi.fn(),
  handleDeployCommand: vi.fn(),
  deploySelectedArtifact: vi.fn(),
}))
const conversationService = vi.hoisted(() => ({
  getConversationById: vi.fn(),
}))

vi.mock('@/server/deploy-command-service', () => service)
vi.mock('@/server/conversation-service', () => conversationService)

import { GET, POST } from './route'

describe('/api/conversations/:id/deploy', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the conversation is missing on GET', async () => {
    conversationService.getConversationById.mockResolvedValueOnce(null)

    const response = await GET(new Request('http://localhost/api/conversations/conv_missing/deploy') as NextRequest, {
      params: Promise.resolve({ id: 'conv_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
    expect(service.listDeployCandidates).not.toHaveBeenCalled()
  })

  it('returns 404 when the conversation is missing on POST', async () => {
    conversationService.getConversationById.mockResolvedValueOnce(null)

    const response = await POST(
      new Request('http://localhost/api/conversations/conv_missing/deploy', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: { 'content-type': 'application/json' },
      }) as NextRequest,
      { params: Promise.resolve({ id: 'conv_missing' }) },
    )

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Conversation not found: conv_missing' })
    expect(service.handleDeployCommand).not.toHaveBeenCalled()
  })

  it('returns candidates on GET when the conversation exists', async () => {
    conversationService.getConversationById.mockResolvedValueOnce({ id: 'conv_1' })
    service.listDeployCandidates.mockResolvedValueOnce([{ artifactId: 'art_1' }])

    const response = await GET(new Request('http://localhost/api/conversations/conv_1/deploy') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ candidates: [{ artifactId: 'art_1' }] })
  })

  it('returns the deploy result on POST when the conversation exists', async () => {
    conversationService.getConversationById.mockResolvedValueOnce({ id: 'conv_1' })
    service.handleDeployCommand.mockResolvedValueOnce({ kind: 'no_candidates', candidates: [], message: { id: 'msg_1' } })

    const response = await POST(
      new Request('http://localhost/api/conversations/conv_1/deploy', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: { 'content-type': 'application/json' },
      }) as NextRequest,
      { params: Promise.resolve({ id: 'conv_1' }) },
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ kind: 'no_candidates', candidates: [], message: { id: 'msg_1' } })
  })

  it('returns 500 for an unexpected deploy lookup failure', async () => {
    conversationService.getConversationById.mockResolvedValueOnce({ id: 'conv_1' })
    service.listDeployCandidates.mockRejectedValueOnce(new Error('boom'))

    const response = await GET(new Request('http://localhost/api/conversations/conv_1/deploy') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'boom' })
  })
})
