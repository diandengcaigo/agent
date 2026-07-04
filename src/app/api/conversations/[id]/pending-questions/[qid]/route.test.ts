import { describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const store = vi.hoisted(() => ({
  PendingQuestionError: class PendingQuestionError extends Error {
    constructor(message: string, public readonly code: 'PENDING_QUESTION_NOT_FOUND') {
      super(message)
      this.name = 'PendingQuestionError'
    }
  },
  pendingQuestions: {
    answer: vi.fn(),
  },
}))

vi.mock('@/server/pending-questions', () => store)

import { POST } from './route'

function request(body: unknown) {
  return new Request('http://localhost/api/conversations/conv_1/pending-questions/q_1', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/conversations/:id/pending-questions/:qid', () => {
  it('returns 404 when the question is missing', async () => {
    store.pendingQuestions.answer.mockImplementationOnce(() => {
      throw new store.PendingQuestionError('Pending question not found', 'PENDING_QUESTION_NOT_FOUND')
    })

    const response = await POST(request({ answers: {} }), {
      params: Promise.resolve({ id: 'conv_1', qid: 'q_missing' }),
    })

    expect(response.status).toBe(404)
  })
})
