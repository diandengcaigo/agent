import type { AdapterName, ModelProvider } from '@/shared/types'

export interface RuntimeProviderCatalogEntry {
  adapterName: AdapterName
  title: string
  description: string
  modelProviders: ModelProvider[]
  profile: 'local' | 'team' | 'enterprise'
  notes: string[]
}

const CATALOG: RuntimeProviderCatalogEntry[] = [
  {
    adapterName: 'mock',
    title: 'Mock Adapter',
    description: 'Deterministic local adapter for tests, docs, and smoke workflows.',
    modelProviders: ['deepseek'],
    profile: 'local',
    notes: ['Used for regression and offline verification.'],
  },
  {
    adapterName: 'custom',
    title: 'Custom Provider Adapter',
    description: 'OpenAI-compatible provider path used for local gateways and compatible backends.',
    modelProviders: ['openai', 'openai-compatible', 'deepseek', 'volcano-ark'],
    profile: 'team',
    notes: ['Supports configured base URLs and provider-specific key fallback.'],
  },
  {
    adapterName: 'claude-code',
    title: 'Claude Code Adapter',
    description: 'Anthropic Claude Code SDK adapter for hosted Claude workflows.',
    modelProviders: ['anthropic'],
    profile: 'team',
    notes: ['Requires Anthropic credentials or a compatible gateway.'],
  },
  {
    adapterName: 'codex',
    title: 'Codex Adapter',
    description: 'OpenAI Codex SDK adapter for Responses-compatible agent runs.',
    modelProviders: ['openai'],
    profile: 'enterprise',
    notes: ['Uses isolated CODEX_HOME runtime and Codex-compatible endpoints.'],
  },
]

export function listRuntimeProviderCatalog(): RuntimeProviderCatalogEntry[] {
  return [...CATALOG]
}

export function getRuntimeProviderCatalogEntry(
  adapterName: AdapterName,
): RuntimeProviderCatalogEntry | undefined {
  return CATALOG.find((entry) => entry.adapterName === adapterName)
}

