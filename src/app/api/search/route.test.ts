import { describe, expect, it, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const service = vi.hoisted(() => ({
  SearchServiceError: class SearchServiceError extends Error {
    constructor(message: string, public readonly code: 'SEARCH_INVALID_QUERY') {
      super(message)
      this.name = 'SearchServiceError'
    }
  },
  searchMessages: vi.fn(),
}))

vi.mock('@/server/search-service', () => service)

import { GET } from './route'

function makeReq(url: string) {
  return new NextRequest(new Request(url))
}

describe('GET /api/search', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    service.searchMessages.mockResolvedValue({ hits: [], total: 0, tookMs: 1 })
  })

  it('returns 400 when q is missing', async () => {
    const res = await GET(makeReq('http://localhost/api/search'))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.ok).toBe(false)
    expect(body.error.code).toBe('INVALID_QUERY')
  })

  it('returns 400 when q is empty string', async () => {
    const res = await GET(makeReq('http://localhost/api/search?q='))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_QUERY')
  })

  it('returns 400 when q is too long', async () => {
    const res = await GET(makeReq(`http://localhost/api/search?q=${'x'.repeat(201)}`))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_QUERY')
  })

  it('returns 400 when limit is out of range', async () => {
    const res = await GET(makeReq('http://localhost/api/search?q=foo&limit=999'))
    expect(res.status).toBe(400)
  })

  it('returns 400 for invalid search syntax', async () => {
    service.searchMessages.mockRejectedValueOnce(
      new service.SearchServiceError('Invalid search syntax', 'SEARCH_INVALID_QUERY'),
    )

    const res = await GET(makeReq('http://localhost/api/search?q=(unclosed'))
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_QUERY')
  })
})
