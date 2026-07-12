import { manifest as fileOpsManifest } from './examples/file-ops-plugin'
import { manifest as gitManifest } from './examples/git-plugin'
import { manifest as webFetchManifest } from './examples/web-fetch-plugin'
import { defaultRegistry, type RegisteredPlugin } from './plugin-registry'

const DEFAULT_MARKETPLACE_PLUGINS = [
  fileOpsManifest,
  gitManifest,
  webFetchManifest,
] as const

export interface MarketplaceSeedSummary {
  total: number
  active: number
  byRiskLevel: Record<string, number>
  plugins: RegisteredPlugin[]
}

export function seedDefaultMarketplacePlugins(): MarketplaceSeedSummary {
  for (const manifest of DEFAULT_MARKETPLACE_PLUGINS) {
    if (!defaultRegistry.getPlugin(manifest.name)) {
      defaultRegistry.registerPlugin(manifest)
    }
  }

  return {
    ...defaultRegistry.getStats(),
    plugins: defaultRegistry.listPlugins(),
  }
}
