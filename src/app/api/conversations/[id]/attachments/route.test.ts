import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  listAttachments: vi.fn(),
  uploadAttachment: vi.fn(),
  AttachmentServiceError: class AttachmentServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'ATTACHMENT_NOT_FOUND'
        | 'ATTACHMENT_DELETE_FAILED'
        | 'ATTACHMENT_EMPTY'
        | 'ATTACHMENT_TOO_LARGE'
        | 'ATTACHMENT_WORKSPACE_NOT_FOUND',
    ) {
      super(message)
      this.name = 'AttachmentServiceError'
    }
  },
}))

vi.mock('@/server/attachment-service', () => service)

import { GET, POST } from './route'

describe('/api/conversations/:id/attachments', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns 404 when the workspace is missing on upload', async () => {
    service.uploadAttachment.mockRejectedValueOnce(
      new service.AttachmentServiceError(
        'Workspace not found for conversation: conv_missing',
        'ATTACHMENT_WORKSPACE_NOT_FOUND',
      ),
    )

    const form = new FormData()
    form.set('file', new File(['hello'], 'hello.txt', { type: 'text/plain' }))
    const request = new Request('http://localhost/api/conversations/conv_missing/attachments', {
      method: 'POST',
      body: form,
    }) as unknown as NextRequest

    const response = await POST(request, { params: Promise.resolve({ id: 'conv_missing' }) })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: 'Workspace not found for conversation: conv_missing',
    })
  })

  it('returns 413 when the file is too large', async () => {
    service.uploadAttachment.mockRejectedValueOnce(
      new service.AttachmentServiceError('File too large (max 20MB)', 'ATTACHMENT_TOO_LARGE'),
    )

    const form = new FormData()
    form.set('file', new File(['hello'], 'hello.txt', { type: 'text/plain' }))
    const request = new Request('http://localhost/api/conversations/conv_1/attachments', {
      method: 'POST',
      body: form,
    }) as unknown as NextRequest

    const response = await POST(request, { params: Promise.resolve({ id: 'conv_1' }) })

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'File too large (max 20MB)' })
  })

  it('returns the attachment list on GET', async () => {
    service.listAttachments.mockResolvedValueOnce([{ id: 'att_1' }])

    const response = await GET(new Request('http://localhost/api/conversations/conv_1/attachments') as NextRequest, {
      params: Promise.resolve({ id: 'conv_1' }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ attachments: [{ id: 'att_1' }] })
  })
})
