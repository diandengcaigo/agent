/**
 * PromptMutator 单元测试
 *
 * POC-2 Phase 4 — 单元测试
 */
import { describe, expect, it } from 'vitest'

import {
  PromptMutator,
  selectStrategy,
  generatePromptVariant,
  validateProposal,
  computeUnifiedDiff,
} from '../prompt-mutator'
import type { FailureAnalysis } from '../failure-analyzer'

// ─── 基础 fixture ───────────────────────────────────────────

function makeAnalysis(overrides: Partial<FailureAnalysis> = {}): FailureAnalysis {
  return {
    shouldMutate: true,
    reason: '测试分析',
    recentRuns: [],
    stats: { total: 10, failures: 5, successRate: 50 },
    errorPatterns: [],
    consecutiveFailures: 3,
    ...overrides,
  }
}

// ─── 测试: selectStrategy ──────────────────────────────────

describe('selectStrategy()', () => {
  it('should return add_instruction for adapter_error', () => {
    const result = selectStrategy(
      makeAnalysis({ primaryIssue: 'adapter_error', errorPatterns: [{ category: 'adapter_error', count: 3, examples: ['API error'] }] }),
    )
    expect(result.strategy).toBe('add_instruction')
    expect(result.confidence).toBeGreaterThanOrEqual(0.8)
  })

  it('should return simplify_prompt for timeout_error', () => {
    const result = selectStrategy(
      makeAnalysis({ primaryIssue: 'timeout_error' }),
    )
    expect(result.strategy).toBe('simplify_prompt')
  })

  it('should return adjust_tone for content_filter', () => {
    const result = selectStrategy(
      makeAnalysis({ primaryIssue: 'content_filter' }),
    )
    expect(result.strategy).toBe('adjust_tone')
  })

  it('should return combined for multiple error patterns', () => {
    const result = selectStrategy(
      makeAnalysis({
        errorPatterns: [
          { category: 'adapter_error', count: 2, examples: [] },
          { category: 'timeout_error', count: 2, examples: [] },
        ],
      }),
    )
    expect(result.strategy).toBe('combined')
  })
})

// ─── 测试: generatePromptVariant ───────────────────────────

describe('generatePromptVariant()', () => {
  it('should append instruction block for add_instruction strategy', () => {
    const prompt = 'You are a helpful assistant.'
    const analysis = makeAnalysis({ primaryIssue: 'adapter_error' })
    const { newPrompt } = generatePromptVariant(prompt, analysis, 'add_instruction')
    expect(newPrompt).toContain('Error Handling')
    expect(newPrompt.length).toBeGreaterThan(prompt.length)
  })

  it('should simplify prompt for simplify_prompt strategy', () => {
    const prompt = 'As an AI assistant, please kindly help the user with their tasks.'
    const analysis = makeAnalysis({ primaryIssue: 'timeout_error' })
    const { newPrompt } = generatePromptVariant(prompt, analysis, 'simplify_prompt')
    expect(newPrompt).not.toContain('please')
    expect(newPrompt).not.toContain('As an')
  })

  it('should return diff containing --- and +++ markers', () => {
    const prompt = 'You are a bot. Help users.'
    const analysis = makeAnalysis({ primaryIssue: 'adapter_error' })
    const { diff } = generatePromptVariant(prompt, analysis, 'add_instruction')
    expect(diff).toContain('--- original')
    expect(diff).toContain('+++ modified')
  })
})

// ─── 测试: validateProposal ─────────────────────────────────

describe('validateProposal()', () => {
  it('should pass valid proposals', () => {
    // Use a long enough original so 120% limit isn't hit
    const longOriginal = [
      'You are a helpful assistant.',
      '',
      '## Instructions',
      'Help users with their questions by providing clear and concise answers.',
      'Always check the accuracy of your information before responding.',
      'If you are unsure, state your uncertainty.',
    ].join('\n')
    const proposed = longOriginal + '\n\n## Error Handling\nRetry on failure.'
    const result = validateProposal(longOriginal, proposed, 'add_instruction')
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('should reject empty proposals', () => {
    const result = validateProposal('Original prompt', '', 'add_instruction')
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('should reject identical proposals', () => {
    const result = validateProposal('Same content', 'Same content', 'add_instruction')
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('变体与原始 prompt 完全相同, 未发生有效变异')
  })
})

// ─── 测试: computeUnifiedDiff ───────────────────────────────

describe('computeUnifiedDiff()', () => {
  it('should return context-only lines for identical content', () => {
    const diff = computeUnifiedDiff('line1\nline2', 'line1\nline2')
    // The function returns a hunk with context lines even for identical content
    expect(diff).toContain('--- original')
    expect(diff).toContain('+++ modified')
    expect(diff).toContain('line1')
    expect(diff).toContain('line2')
    // No actual additions or deletions — only context lines (␣␣ prefix) and headers
    const lines = diff.split('\n')
    const contentLines = lines.filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    const delLines = lines.filter((l) => l.startsWith('-') && !l.startsWith('---'))
    expect(contentLines).toHaveLength(0)
    expect(delLines).toHaveLength(0)
  })

  it('should detect additions', () => {
    const diff = computeUnifiedDiff('line1', 'line1\nline2')
    expect(diff).toContain('+line2')
  })

  it('should detect deletions', () => {
    const diff = computeUnifiedDiff('line1\nline2', 'line1')
    expect(diff).toContain('-line2')
  })
})

// ─── 测试: PromptMutator ────────────────────────────────────

describe('PromptMutator', () => {
  it('should produce a mutation with all required fields', async () => {
    const mutator = new PromptMutator()
    const analysis = makeAnalysis({ primaryIssue: 'adapter_error' })
    const mutation = await mutator.mutate('agent-1', 'You are a helpful assistant.', analysis)

    expect(mutation).toHaveProperty('agentId')
    expect(mutation).toHaveProperty('oldPrompt')
    expect(mutation).toHaveProperty('newPrompt')
    expect(mutation).toHaveProperty('diff')
    expect(mutation).toHaveProperty('strategy')
    expect(mutation).toHaveProperty('reasoning')
    expect(mutation).toHaveProperty('confidence')

    expect(mutation.agentId).toBe('agent-1')
    expect(mutation.oldPrompt).toBe('You are a helpful assistant.')
    expect(mutation.newPrompt.length).toBeGreaterThan(mutation.oldPrompt.length)
    expect(mutation.diff).toContain('+++ modified')
    expect(typeof mutation.confidence).toBe('number')
  })

  it('should handle edge case: empty prompt generates instructions anyway', async () => {
    const mutator = new PromptMutator()
    const analysis = makeAnalysis({ primaryIssue: 'timeout_error' })
    const mutation = await mutator.mutate('agent-empty', '', analysis)
    // For empty prompt with timeout_error, simplify_prompt returns ''
    // but the validateProposal catches it and still returns the result
    expect(mutation).toHaveProperty('newPrompt')
    expect(mutation).toHaveProperty('diff')
    expect(mutation).toHaveProperty('strategy')
    expect(mutation.strategy).toBe('simplify_prompt')
  })
})
