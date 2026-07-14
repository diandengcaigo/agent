import type { V8FeatureFlags } from '@/config/v8-features'
import type { V9FeatureFlags } from '@/config/v9-features'

export interface SupplyChainGateState {
  v8FederationEnabled: boolean
  v9CapabilitySupplyChainEnabled: boolean
}

export interface SupplyChainGateOverrides {
  v8Federation?: string | null
  v9CapabilitySupplyChain?: string | null
}

export function resolveSupplyChainGateState(
  v8Flags: Pick<V8FeatureFlags, 'federationEnabled'>,
  v9Flags: Pick<V9FeatureFlags, 'capabilitySupplyChainEnabled'>,
  overrides?: SupplyChainGateOverrides,
): SupplyChainGateState {
  const allowOverrides = process.env.AGENTHUB_V9_GATE_OVERRIDES === 'true'
  if (!allowOverrides) {
    return {
      v8FederationEnabled: v8Flags.federationEnabled,
      v9CapabilitySupplyChainEnabled: v9Flags.capabilitySupplyChainEnabled,
    }
  }

  return {
    v8FederationEnabled: parseBooleanOverride(overrides?.v8Federation, v8Flags.federationEnabled),
    v9CapabilitySupplyChainEnabled: parseBooleanOverride(
      overrides?.v9CapabilitySupplyChain,
      v9Flags.capabilitySupplyChainEnabled,
    ),
  }
}

function parseBooleanOverride(value: string | null | undefined, fallback: boolean): boolean {
  if (value === undefined || value === null || value.trim() === '') return fallback
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return fallback
}
