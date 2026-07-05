import { describe, expect, it } from 'vitest'

import { getSupplyChainSbomFragment } from './supply-chain-sbom'

describe('supply-chain-sbom', () => {
  it('exports a local sbom fragment from package metadata', () => {
    const fragment = getSupplyChainSbomFragment()

    expect(fragment.format).toBe('paac-sbom-fragment-v1')
    expect(fragment.packageName).toBeDefined()
    expect(fragment.packageVersion).toBeDefined()
    expect(fragment.componentCount).toBe(fragment.components.length)
    expect(fragment.components.length).toBeGreaterThan(0)
    expect(fragment.components.some((component) => component.kind === 'runtime')).toBe(true)
    expect(fragment.components.some((component) => component.kind === 'development')).toBe(true)
    expect(fragment.ready).toBe(fragment.lockfilePresent)
  })
})
