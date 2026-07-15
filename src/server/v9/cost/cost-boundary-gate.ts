import type { V8FeatureFlags } from '@/config/v8-features'
import type { V9FeatureFlags } from '@/config/v9-features'

export interface CostBoundaryGateState {
  v8CommercializationEnabled: boolean
  v9CostBoundaryEnabled: boolean
}

export interface CostBoundaryGateOverrides {
  v8Commercialization?: string | null
  v9CostBoundary?: string | null
}

export function resolveCostBoundaryGateState(
  v8Flags: Pick<V8FeatureFlags, 'commercializationEnabled'>,
  v9Flags: Pick<V9FeatureFlags, 'costBoundaryEnabled'>,
  overrides?: CostBoundaryGateOverrides,
): CostBoundaryGateState {
  const allowOverrides = process.env.AGENTHUB_V9_GATE_OVERRIDES === 'true'
  if (!allowOverrides) {
    return {
      v8CommercializationEnabled: v8Flags.commercializationEnabled,
      v9CostBoundaryEnabled: v9Flags.costBoundaryEnabled,
    }
  }

  return {
    v8CommercializationEnabled: parseBooleanOverride(overrides?.v8Commercialization, v8Flags.commercializationEnabled),
    v9CostBoundaryEnabled: parseBooleanOverride(overrides?.v9CostBoundary, v9Flags.costBoundaryEnabled),
  }
}

function parseBooleanOverride(value: string | null | undefined, fallback: boolean): boolean {
  if (value === undefined || value === null || value.trim() === '') return fallback
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return fallback
}
