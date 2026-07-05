import { describe, expect, it } from 'vitest'

import { getRuntimeProviderCatalogEntry, listRuntimeProviderCatalog } from './runtime-provider-catalog'

describe('runtime-provider-catalog', () => {
  it('lists the supported runtime provider adapters', () => {
    const catalog = listRuntimeProviderCatalog()

    expect(catalog.map((entry) => entry.adapterName)).toEqual(['mock', 'custom', 'claude-code', 'codex'])
    expect(catalog.find((entry) => entry.adapterName === 'codex')?.profile).toBe('enterprise')
  })

  it('returns entries by adapter name', () => {
    expect(getRuntimeProviderCatalogEntry('custom')?.modelProviders).toContain('openai-compatible')
  })
})

