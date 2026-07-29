import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'

const draftService = vi.hoisted(() => ({
  createAgentConfigDraft: vi.fn(),
}))

vi.mock('@/server/agent-draft-service', () => draftService)

import { POST } from './route'

function postRequest(body: unknown) {
  return new Request('http://localhost/api/agents/draft', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  }) as unknown as NextRequest
}

describe('/api/agents/draft', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns a structured draft when the request is valid', async () => {
    draftService.createAgentConfigDraft.mockResolvedValueOnce({
      name: '代码工程师',
      avatar: '🤖',
      description: 'desc',
      capabilities: ['代码实现'],
      systemPrompt: 'prompt',
      adapterName: 'custom',
      modelProvider: 'deepseek',
      modelId: 'deepseek-v4-flash',
      toolNames: ['fs_read', 'fs_write', 'bash'],
      supportsVision: true,
      rationale: ['reason'],
      assumptions: [{ label: '模型', detail: 'default' }],
      toolPermissionSummaries: [
        { toolName: 'fs_read', label: '读取文件', desc: '读取工作区内文件' },
      ],
    })

    const response = await POST(postRequest({ intent: '创建一个能修改本地代码并运行测试的 agent' }))
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.draft.name).toBe('代码工程师')
    expect(draftService.createAgentConfigDraft).toHaveBeenCalledOnce()
  })

  it('returns 400 for invalid payloads', async () => {
    const response = await POST(postRequest({ intent: '' }))

    expect(response.status).toBe(400)
    expect(draftService.createAgentConfigDraft).not.toHaveBeenCalled()
  })

  it('returns 500 when draft generation fails unexpectedly', async () => {
    draftService.createAgentConfigDraft.mockRejectedValueOnce(new Error('provider unavailable'))

    const response = await POST(postRequest({ intent: '创建一个 agent' }))

    expect(response.status).toBe(500)
  })
})
