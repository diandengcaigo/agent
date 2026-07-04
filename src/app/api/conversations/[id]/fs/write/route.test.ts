import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getWorkspaceForConversation: vi.fn(),
  writeFileInWorkspace: vi.fn(),
  FsServiceError: class FsServiceError extends Error {
    constructor(
      message: string,
      public readonly code:
        | 'NOT_A_FILE'
        | 'FILE_TOO_LARGE'
        | 'CONTENT_TOO_LARGE'
        | 'WORKSPACE_QUOTA_EXCEEDED'
        | 'WORKSPACE_FILE_COUNT_EXCEEDED'
        | 'NOT_A_DIRECTORY',
    ) {
      super(message)
      this.name = 'FsServiceError'
    }
  },
}))

const workspaceUtils = vi.hoisted(() => ({
  WorkspacePathError: class WorkspacePathError extends Error {
    constructor(
      message: string,
      public readonly code: 'PATH_OUTSIDE_WORKSPACE' | 'PATH_OUTSIDE_ALLOWLIST',
    ) {
      super(message)
      this.name = 'WorkspacePathError'
    }
  },
}))

vi.mock('@/server/fs-service', () => service)
vi.mock('@/server/workspace-utils', () => workspaceUtils)

import { POST } from './route'

function request(body: unknown) {
  return new NextRequest('http://localhost/api/conversations/c1/fs/write', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  })
}

describe('/api/conversations/:id/fs/write', () => {
  it('returns 403 for workspace escapes', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.writeFileInWorkspace.mockImplementationOnce(() => {
      throw new workspaceUtils.WorkspacePathError('Path "x" is outside workspace', 'PATH_OUTSIDE_WORKSPACE')
    })

    const response = await POST(request({ path: '../etc/passwd', content: 'x' }), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(403)
  })

  it('returns 413 for content limit', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.writeFileInWorkspace.mockImplementationOnce(() => {
      throw new service.FsServiceError('Content too large: big', 'CONTENT_TOO_LARGE')
    })

    const response = await POST(request({ path: 'big.txt', content: 'x' }), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(413)
  })

  it('returns 413 for quota pressure', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.writeFileInWorkspace.mockImplementationOnce(() => {
      throw new service.FsServiceError('Workspace quota exceeded', 'WORKSPACE_QUOTA_EXCEEDED')
    })

    const response = await POST(request({ path: 'big.txt', content: 'x' }), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(413)
  })
})
