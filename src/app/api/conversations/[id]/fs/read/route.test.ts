import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  getWorkspaceForConversation: vi.fn(),
  readFileInWorkspace: vi.fn(),
  FsServiceError: class FsServiceError extends Error {
    constructor(
      message: string,
      public readonly code: 'NOT_A_FILE' | 'FILE_TOO_LARGE' | 'CONTENT_TOO_LARGE' | 'WORKSPACE_QUOTA_EXCEEDED' | 'WORKSPACE_FILE_COUNT_EXCEEDED' | 'NOT_A_DIRECTORY',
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

import { GET } from './route'

function request(url: string) {
  return new NextRequest(url)
}

describe('/api/conversations/:id/fs/read', () => {
  it('returns 403 for workspace escapes', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.readFileInWorkspace.mockImplementationOnce(() => {
      throw new workspaceUtils.WorkspacePathError('Path "x" is outside workspace', 'PATH_OUTSIDE_WORKSPACE')
    })

    const response = await GET(request('http://localhost/api/conversations/c1/fs/read?path=../../etc/passwd'), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(403)
  })

  it('returns 413 for oversized files', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.readFileInWorkspace.mockImplementationOnce(() => {
      throw new service.FsServiceError('File too large: big.txt', 'FILE_TOO_LARGE')
    })

    const response = await GET(request('http://localhost/api/conversations/c1/fs/read?path=big.txt'), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(413)
  })

  it('returns 400 when target is not a file', async () => {
    service.getWorkspaceForConversation.mockResolvedValueOnce({ id: 'ws_1' })
    service.readFileInWorkspace.mockImplementationOnce(() => {
      throw new service.FsServiceError('Not a file: folder', 'NOT_A_FILE')
    })

    const response = await GET(request('http://localhost/api/conversations/c1/fs/read?path=folder'), {
      params: Promise.resolve({ id: 'c1' }),
    })

    expect(response.status).toBe(400)
  })
})
