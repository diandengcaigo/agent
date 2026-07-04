import { describe, expect, it } from 'vitest'

import type { AgentRow } from '@/db/schema'

import { agentRegistry } from './registry'

function agentFixture(partial: Partial<AgentRow>): AgentRow {
  const now = Date.now()
  return {
    id: 'ag_router_test',
    name: 'Router Test',
    avatar: '🤖',
    description: 'Router test agent',
    capabilities: ['code_write'],
    systemPrompt: 'You are a router test agent',
    adapterName: 'custom',
    modelProvider: 'openai',
    modelId: 'gpt-4o-mini',
    apiKey: null,
    apiBaseUrl: null,
    toolNames: [],
    workspacePathAllowlist: [],
    isBuiltin: false,
    isOrchestrator: false,
    supportsVision: false,
    mcpServerIds: [],
    skillIds: [],
    createdAt: now,
    ...partial,
  }
}

describe('agent registry routing', () => {
  it('keeps a healthy primary adapter on the fast path', () => {
    const decision = agentRegistry.routeAdapter(agentFixture({ adapterName: 'custom' }))

    expect(decision.selectedAdapter).toBe('custom')
    expect(decision.degraded).toBe(false)
    expect(decision.reason).toBe('primary adapter selected')
  })

  it('falls back to mock when the requested adapter is not configured', () => {
    const decision = agentRegistry.routeAdapter(
      agentFixture({
        adapterName: 'custom',
        modelProvider: null,
        modelId: null,
      }),
    )

    expect(decision.selectedAdapter).toBe('mock')
    expect(decision.degraded).toBe(true)
    expect(decision.reason).toContain('fell back')
  })

  it('falls back to mock when the budget is exhausted', () => {
    const decision = agentRegistry.routeAdapter(agentFixture({ adapterName: 'codex' }), {
      budgetRemainingTokens: 0,
    })

    expect(decision.selectedAdapter).toBe('mock')
    expect(decision.degraded).toBe(true)
    expect(decision.reason).toContain('budget exhausted')
  })

  it('can route by required capabilities metadata', () => {
    const decision = agentRegistry.routeAdapter(
      agentFixture({
        adapterName: 'custom',
        capabilities: ['code_review'],
      }),
      { requiredCapabilities: ['code_write'] },
    )

    expect(decision.capabilityCoverage).toEqual({
      required: 1,
      matched: 0,
      missing: ['code_write'],
    })
    expect(decision.selectedAdapter).toBe('mock')
  })
})
