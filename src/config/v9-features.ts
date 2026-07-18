/**
 * V9 Feature Flag 配置
 *
 * V9 能力默认开启，通过环境变量 `AGENTHUB_V9_FEATURES`
 * 可单独关闭（如 `AGENTHUB_V9_FEATURES=costBoundaryEnabled=false`）。
 */

export type V9FeatureFlag =
  | 'federatedDirectoryEnabled'
  | 'capabilitySupplyChainEnabled'
  | 'federatedExecutionEnabled'
  | 'costBoundaryEnabled'
  | 'partnerSettlementEnabled'
  | 'customerValidationEnabled'

export type V9FeatureFlags = Record<V9FeatureFlag, boolean>

const V9_DEFAULTS: V9FeatureFlags = {
  federatedDirectoryEnabled: true,
  capabilitySupplyChainEnabled: true,
  federatedExecutionEnabled: true,
  costBoundaryEnabled: true,
  partnerSettlementEnabled: true,
  customerValidationEnabled: true,
}

export function buildV9FeatureFlags(overrides?: Partial<V9FeatureFlags>): V9FeatureFlags {
  const flags: V9FeatureFlags = { ...V9_DEFAULTS }

  const envStr = process.env.AGENTHUB_V9_FEATURES
  if (envStr) {
    for (const part of envStr.split(',')) {
      const [key, rawValue] = part.split('=')
      if (key && rawValue !== undefined && key in V9_DEFAULTS) {
        ;(flags as Record<string, boolean>)[key] = rawValue === 'true'
      }
    }
  }

  if (overrides) {
    Object.assign(flags, overrides)
  }

  return flags
}

let cachedFlags: V9FeatureFlags | null = null

export function getV9FeatureFlags(): V9FeatureFlags {
  if (!cachedFlags) {
    cachedFlags = buildV9FeatureFlags()
  }
  return cachedFlags
}

export function isV9Enabled(flag: V9FeatureFlag): boolean {
  return getV9FeatureFlags()[flag]
}

export function resetV9FeatureFlags(): void {
  cachedFlags = null
}
