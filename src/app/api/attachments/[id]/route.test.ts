import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  deleteAttachment: vi.fn(),
  getAttachment: vi.fn(),
  getAttachmentAbsolutePath: vi.fn(),
  AttachmentServiceError: class AttachmentServiceError extends Error {
    constructor(message: string, public readonly code: 'ATTACHMENT_NOT_FOUND' | 'ATTACHMENT_DELETE_FAILED') {
      super(message)
      this.name = 'AttachmentServiceError'
    }
  },
}))

vi.mock('@/server/attachment-service', () => service)

import { DELETE } from './route'

describe('/api/attachments/:id', () => {
  it('returns 404 when the attachment is missing on delete', async () => {
    service.deleteAttachment.mockRejectedValueOnce(
      new service.AttachmentServiceError('Attachment not found: at_missing', 'ATTACHMENT_NOT_FOUND'),
    )

    const response = await DELETE(new Request('http://localhost/api/attachments/at_missing', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'at_missing' }),
    })

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'Attachment not found: at_missing' })
  })

  it('returns 500 for unexpected delete failures', async () => {
    service.deleteAttachment.mockRejectedValueOnce(new Error('disk is read-only'))

    const response = await DELETE(new Request('http://localhost/api/attachments/at_1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'at_1' }),
    })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'disk is read-only' })
  })
})
