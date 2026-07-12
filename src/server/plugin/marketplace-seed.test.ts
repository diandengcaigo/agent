import { describe, expect, it } from 'vitest'

import { seedDefaultMarketplacePlugins } from './marketplace-seed'

describe('marketplace seed', () => {
  it('registers the example marketplace plugins once', () => {
    const snapshot = seedDefaultMarketplacePlugins()

    expect(snapshot.total).toBeGreaterThanOrEqual(3)
    expect(snapshot.active).toBeGreaterThanOrEqual(3)
    expect(snapshot.plugins.map((plugin) => plugin.manifest.name)).toEqual(
      expect.arrayContaining([
        '@agenthub/file-ops',
        '@agenthub/git',
        '@agenthub/web-fetch',
      ]),
    )
  })
})
