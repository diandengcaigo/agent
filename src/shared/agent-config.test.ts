import { describe, expect, it } from 'vitest'

import {
  AgentConfigPayloadSchema,
  isImageAvatar,
  normalizeAgentAvatar,
} from './agent-config'

describe('agent-config', () => {
  it('normalizes empty avatar values to the default emoji', () => {
    expect(normalizeAgentAvatar('')).toBe('🤖')
    expect(normalizeAgentAvatar('   ')).toBe('🤖')
  })

  it('accepts emoji, image URLs, and orchestrator configs', () => {
    const payload = AgentConfigPayloadSchema.parse({
      version: 1,
      agent: {
        name: 'Orchestrator',
        avatar: 'https://example.com/avatar.png',
        description: 'Coordinates group chats',
        capabilities: ['dispatch'],
        systemPrompt: 'You are an orchestrator.',
        adapterName: 'custom',
        modelProvider: 'anthropic',
        modelId: 'claude-sonnet-4-7',
        toolNames: ['plan_tasks'],
        mcpServerIds: ['mcp_1'],
        workspacePathAllowlist: ['/tmp'],
        supportsVision: true,
        isOrchestrator: true,
        apiKey: null,
        apiBaseUrl: 'https://api.anthropic.com',
      },
    })

    expect(payload.agent.isOrchestrator).toBe(true)
    expect(payload.agent.avatar).toBe('https://example.com/avatar.png')
    expect(isImageAvatar(payload.agent.avatar)).toBe(true)
  })

  it('rejects custom configs without a provider or model id', () => {
    expect(() =>
      AgentConfigPayloadSchema.parse({
        version: 1,
        agent: {
          name: 'Broken',
          avatar: '🤖',
          description: 'Missing model wiring',
          capabilities: [],
          systemPrompt: 'You are broken.',
          adapterName: 'custom',
          toolNames: [],
          mcpServerIds: [],
          workspacePathAllowlist: [],
          supportsVision: true,
          isOrchestrator: false,
          apiKey: null,
          apiBaseUrl: null,
        },
      }),
    ).toThrow('Custom agent config requires modelProvider and modelId')
  })
})
