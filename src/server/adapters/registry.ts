import type { AgentRow } from '@/db/schema'
import type { AdapterName } from '@/shared/types'

import { ClaudeCodeAdapter } from './claude-code-adapter'
import { CodexAdapter } from './codex-adapter'
import { CustomAgentAdapter } from './custom-agent-adapter'
import { MockAdapter } from './mock-adapter'
import type { AgentPlatformAdapter } from './types'

/**
 * AgentRegistry — 根据 Agent.adapterName 路由到对应实现。
 *
 * Codex adapter 走 @openai/codex-sdk。
 */
class AgentRegistry {
  private adapters = new Map<AdapterName, AgentPlatformAdapter>()

  register(adapter: AgentPlatformAdapter): void {
    this.adapters.set(adapter.name, adapter)
  }

  routeAdapter(
    agent: AgentRow,
    options: AdapterRouteOptions = {},
  ): AdapterRouteDecision {
    const capabilityCoverage = getCapabilityCoverage(options.requiredCapabilities, agent.capabilities ?? [])
    const fallbackChain = buildFallbackChain(agent.adapterName, options.preferredFallbackAdapters)
    const healthyCandidates = fallbackChain.filter((adapterName) => this.isCandidateHealthy(adapterName, agent))
    const selectedAdapter = selectCandidate(healthyCandidates, agent, options, capabilityCoverage)
    const selectedReason = buildRouteReason(agent, selectedAdapter, capabilityCoverage, options)

    return {
      requestedAdapter: agent.adapterName,
      selectedAdapter,
      fallbackChain,
      capabilityCoverage,
      reason: selectedReason,
      degraded:
        selectedAdapter !== agent.adapterName ||
        capabilityCoverage.missing.length > 0 ||
        (options.budgetRemainingTokens ?? null) !== null && (options.budgetRemainingTokens ?? 1) <= 0,
    }
  }

  getAdapter(agent: AgentRow, options: AdapterRouteOptions = {}): AgentPlatformAdapter {
    const decision = this.routeAdapter(agent, options)
    const adapter = this.adapters.get(decision.selectedAdapter)
    if (!adapter) {
      throw new Error(
        `No adapter registered for "${decision.selectedAdapter}" (agent: ${agent.name} / ${agent.id})`,
      )
    }
    return adapter
  }

  private isCandidateHealthy(adapterName: AdapterName, agent: AgentRow): boolean {
    if (!this.adapters.has(adapterName)) return false
    switch (adapterName) {
      case 'mock':
        return true
      case 'custom':
        return Boolean(agent.modelProvider && agent.modelId)
      case 'claude-code':
        return Boolean(agent.apiKey?.trim() || process.env.ANTHROPIC_API_KEY?.trim())
      case 'codex':
        return Boolean(agent.apiKey?.trim() || process.env.OPENAI_API_KEY?.trim())
    }
  }
}

export interface AdapterRouteOptions {
  requiredCapabilities?: string[]
  budgetRemainingTokens?: number | null
  preferredFallbackAdapters?: AdapterName[]
}

export interface AdapterRouteDecision {
  requestedAdapter: AdapterName
  selectedAdapter: AdapterName
  fallbackChain: AdapterName[]
  capabilityCoverage: {
    required: number
    matched: number
    missing: string[]
  }
  reason: string
  degraded: boolean
}

function buildFallbackChain(
  requested: AdapterName,
  preferredFallbackAdapters?: AdapterName[],
): AdapterName[] {
  const fallbacks = preferredFallbackAdapters ?? ['custom', 'claude-code', 'codex', 'mock']
  return Array.from(new Set([requested, ...fallbacks]))
}

function selectCandidate(
  healthyCandidates: AdapterName[],
  agent: AgentRow,
  options: AdapterRouteOptions,
  capabilityCoverage: AdapterRouteDecision['capabilityCoverage'],
): AdapterName {
  if (options.budgetRemainingTokens !== undefined && options.budgetRemainingTokens !== null) {
    if (options.budgetRemainingTokens <= 0 && healthyCandidates.includes('mock')) {
      return 'mock'
    }
  }

  if (capabilityCoverage.missing.length > 0 && healthyCandidates.includes('mock')) {
    return 'mock'
  }

  if (healthyCandidates.includes(agent.adapterName)) {
    return agent.adapterName
  }

  return healthyCandidates[0] ?? 'mock'
}

function getCapabilityCoverage(required: string[] | undefined, agentCapabilities: string[] = []) {
  const normalizedRequired = Array.from(
    new Set((required ?? []).map((item) => item.trim()).filter((item) => item.length > 0)),
  )
  const missing = normalizedRequired.filter((capability) => !agentCapabilities.includes(capability))
  return {
    required: normalizedRequired.length,
    matched: normalizedRequired.length - missing.length,
    missing,
  }
}

function buildRouteReason(
  agent: AgentRow,
  selectedAdapter: AdapterName,
  coverage: AdapterRouteDecision['capabilityCoverage'],
  options: AdapterRouteOptions,
): string {
  if (selectedAdapter === agent.adapterName && coverage.missing.length === 0) {
    return 'primary adapter selected'
  }
  if (options.budgetRemainingTokens !== undefined && options.budgetRemainingTokens !== null && options.budgetRemainingTokens <= 0) {
    return 'budget exhausted; fell back to mock'
  }
  if (coverage.missing.length > 0) {
    return `required capabilities missing: ${coverage.missing.join(', ')}`
  }
  if (selectedAdapter !== agent.adapterName) {
    return `primary adapter unavailable; fell back to ${selectedAdapter}`
  }
  return 'adapter route selected'
}

function buildRegistry(): AgentRegistry {
  const reg = new AgentRegistry()
  reg.register(new MockAdapter())
  reg.register(new CustomAgentAdapter())
  reg.register(new ClaudeCodeAdapter())
  reg.register(new CodexAdapter())
  return reg
}

// adapter 都是无状态翻译器（SDK client 实例化 cheap），不必跨 HMR 保活。
// 每次模块加载重建，dev 添加新 adapter 自动生效。
export const agentRegistry = buildRegistry()
