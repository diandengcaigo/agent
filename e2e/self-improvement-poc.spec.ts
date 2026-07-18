/**
 * Self-Improvement POC-2 E2E 测试
 *
 * 验证自改进系统的核心流程：
 *   1. POST /api/self-improvement/mutations → 验证返回 mutation 对象
 *   2. 携带自定义 agentId 和 prompt → 验证响应包含正确的 mutation
 */

import { expect, test } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Tests ──────────────────────────────────────────────────

test.describe('Self-Improvement POC-2 E2E', () => {
  test('POST /api/self-improvement/mutations returns 200 with mutation object', async ({ request }) => {
    const response = await request.post(`${BASE}/api/self-improvement/mutations`, {
      data: {
        agentId: 'e2e-self-improvement-agent',
        prompt: 'You are a helpful assistant.',
      },
    })

    expect(response.status()).toBe(200)

    const body = await response.json()

    // 验证返回结构
    expect(body).toHaveProperty('success')
    expect(body.success).toBe(true)
    expect(body).toHaveProperty('mutation')

    // 验证 mutation 对象
    const mutation = body.mutation
    expect(mutation).toHaveProperty('agentId')
    expect(mutation).toHaveProperty('oldPrompt')
    expect(mutation).toHaveProperty('newPrompt')
    expect(mutation).toHaveProperty('diff')
    expect(mutation).toHaveProperty('strategy')
    expect(mutation).toHaveProperty('reasoning')
    expect(mutation).toHaveProperty('confidence')

    expect(mutation.agentId).toBe('e2e-self-improvement-agent')
    expect(mutation.oldPrompt).toBe('You are a helpful assistant.')
    expect(mutation.newPrompt.length).toBeGreaterThan(mutation.oldPrompt.length)
    expect(mutation.diff).toContain('--- original')
    expect(mutation.diff).toContain('+++ modified')
    expect(typeof mutation.confidence).toBe('number')
    expect(mutation.confidence).toBeGreaterThan(0)
    expect(mutation.confidence).toBeLessThanOrEqual(1)
  })

  test('POST /api/self-improvement/mutations without body uses defaults', async ({ request }) => {
    const response = await request.post(`${BASE}/api/self-improvement/mutations`, {
      data: {},
    })

    expect(response.status()).toBe(200)

    const body = await response.json()
    expect(body.success).toBe(true)
    expect(body.mutation.agentId).toBe('e2e-test-agent')
    expect(body.mutation.oldPrompt).toBe('You are a helpful assistant.')
  })

  test('POST /api/self-improvement/mutations with custom prompt works', async ({ request }) => {
    const customPrompt = 'As an AI assistant, please help the user with coding.'
    const response = await request.post(`${BASE}/api/self-improvement/mutations`, {
      data: {
        agentId: 'e2e-coding-agent',
        prompt: customPrompt,
      },
    })

    expect(response.status()).toBe(200)

    const body = await response.json()
    expect(body.mutation.oldPrompt).toBe(customPrompt)
    expect(body.mutation.newPrompt).not.toBe(customPrompt)
    expect(body.mutation.agentId).toBe('e2e-coding-agent')
  })
})
