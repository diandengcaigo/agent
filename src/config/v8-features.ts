/**
 * V8 Feature Flag 配置
 *
 * V8 进入实施阶段后，仍然保留受控释放边界。
 * 所有 V8 flags 默认关闭，通过环境变量 `AGENTHUB_V8_FEATURES`
 * 按需显式开启，避免把 POC 误标为正式发布能力。
 */

export type V8FeatureFlag =
  | 'selfImprovement'
  | 'evaluation'
  | 'canary'
  | 'temporalPoc'

export type V8FeatureFlags = Record<V8FeatureFlag, boolean>

const V8_DEFAULTS: V8FeatureFlags = {
  selfImprovement: false,
  evaluation: false,
  canary: false,
  temporalPoc: false,
}

export function buildV8FeatureFlags(overrides?: Partial<V8FeatureFlags>): V8FeatureFlags {
  const flags: V8FeatureFlags = { ...V8_DEFAULTS }

  const envStr = process.env.AGENTHUB_V8_FEATURES
  if (envStr) {
    for (const part of envStr.split(',')) {
      const [key, rawValue] = part.split('=')
      if (key && rawValue !== undefined && key in V8_DEFAULTS) {
        ;(flags as Record<string, boolean>)[key] = rawValue === 'true'
      }
    }
  }

  if (overrides) {
    Object.assign(flags, overrides)
  }

  return flags
}

let cachedFlags: V8FeatureFlags | null = null

export function getV8FeatureFlags(): V8FeatureFlags {
  if (!cachedFlags) {
    cachedFlags = buildV8FeatureFlags()
  }
  return cachedFlags
}

export function isV8Enabled(flag: V8FeatureFlag): boolean {
  return getV8FeatureFlags()[flag]
}

export function resetV8FeatureFlags(): void {
  cachedFlags = null
}
