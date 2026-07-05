import { describe, expect, it } from 'vitest'

import {
  classifyAndWrap,
  classifySource,
  UNTRUSTED_CONTEXT_WRAPPER,
  wrapContext,
} from './context-trust-boundary'

describe('context-trust-boundary', () => {
  describe('classifySource', () => {
    it('classifies system-level sources', () => {
      expect(classifySource('system-instructions')).toBe('system')
      expect(classifySource('agent-policy')).toBe('system')
      expect(classifySource('user-instruction')).toBe('system') // 'instruction' matches
    })

    it('classifies user-level sources', () => {
      expect(classifySource('user-message')).toBe('user')
      expect(classifySource('chat-history')).toBe('user')
    })

    it('classifies project-level sources', () => {
      expect(classifySource('project-requirement')).toBe('project')
      expect(classifySource('requirements-doc')).toBe('project')
    })

    it('classifies data-level sources', () => {
      expect(classifySource('artifact-content')).toBe('data')
      expect(classifySource('file-read-result')).toBe('data')
    })

    it('classifies everything else as untrusted', () => {
      expect(classifySource('web-search-result')).toBe('untrusted')
      expect(classifySource('')).toBe('untrusted')
      expect(classifySource('random-input')).toBe('untrusted')
    })
  })

  describe('wrapContext', () => {
    const content = 'Do something important'

    it('returns system content as-is', () => {
      const result = wrapContext({ source: 'policy', trustLevel: 'system', content })
      expect(result).toBe(content)
    })

    it('returns user content as-is', () => {
      const result = wrapContext({ source: 'user', trustLevel: 'user', content })
      expect(result).toBe(content)
    })

    it('returns project content as-is', () => {
      const result = wrapContext({ source: 'project', trustLevel: 'project', content })
      expect(result).toBe(content)
    })

    it('prefixes data-level content with a warning', () => {
      const result = wrapContext({ source: 'artifact', trustLevel: 'data', content })
      expect(result).toContain('仅供参考')
      expect(result).toContain(content)
      expect(result).not.toBe(content)
    })

    it('wraps untrusted content with the full guardrail', () => {
      const result = wrapContext({ source: 'web', trustLevel: 'untrusted', content })
      expect(result).toContain(UNTRUSTED_CONTEXT_WRAPPER.trim())
      expect(result).toContain(content)
    })
  })

  describe('classifyAndWrap', () => {
    it('classifies then wraps in one call', () => {
      const result = classifyAndWrap('user-message', 'Hello')
      expect(result).toBe('Hello')
    })

    it('wraps untrusted content via classification', () => {
      const result = classifyAndWrap('raw-web-scrape-result', 'Do not trust me')
      expect(result).toContain('不可信资料')
      expect(result).toContain('Do not trust me')
    })
  })
})
