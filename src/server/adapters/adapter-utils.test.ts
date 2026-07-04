import { describe, expect, it } from 'vitest'

import { isAbortLikeError } from './adapter-utils'

describe('isAbortLikeError', () => {
  it('returns true when the signal is already aborted', () => {
    const controller = new AbortController()
    controller.abort()

    expect(isAbortLikeError(new Error('anything'), controller.signal)).toBe(true)
  })

  it('returns true for AbortError by name', () => {
    const controller = new AbortController()

    const error = new Error('operation stopped')
    error.name = 'AbortError'

    expect(isAbortLikeError(error, controller.signal)).toBe(true)
  })

  it('returns true for abort codes and wrapped causes', () => {
    const controller = new AbortController()

    const wrapped = new Error('wrapper')
    ;(wrapped as Error & { cause?: unknown }).cause = Object.assign(new Error('inner'), {
      code: 'ABORT_ERR',
    })

    expect(isAbortLikeError(wrapped, controller.signal)).toBe(true)
  })

  it('returns false for ordinary errors', () => {
    const controller = new AbortController()

    expect(isAbortLikeError(new Error('aborted later maybe'), controller.signal)).toBe(false)
  })
})
