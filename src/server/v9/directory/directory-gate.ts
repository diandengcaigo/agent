import type { V8FeatureFlags } from '@/config/v8-features'
import type { V9FeatureFlags } from '@/config/v9-features'

export interface DirectoryGateState {
  v8FederationEnabled: boolean
  v9FederatedDirectoryEnabled: boolean
}

export interface DirectoryGateOverrides {
  v8Federation?: string | null
  v9FederatedDirectory?: string | null
}

export function resolveDirectoryGateState(
  v8Flags: Pick<V8FeatureFlags, 'federationEnabled'>,
  v9Flags: Pick<V9FeatureFlags, 'federatedDirectoryEnabled'>,
  overrides?: DirectoryGateOverrides,
): DirectoryGateState {
  const allowOverrides = process.env.AGENTHUB_V9_GATE_OVERRIDES === 'true'
  if (!allowOverrides) {
    return {
      v8FederationEnabled: v8Flags.federationEnabled,
      v9FederatedDirectoryEnabled: v9Flags.federatedDirectoryEnabled,
    }
  }

  return {
    v8FederationEnabled: parseBooleanOverride(overrides?.v8Federation, v8Flags.federationEnabled),
    v9FederatedDirectoryEnabled: parseBooleanOverride(overrides?.v9FederatedDirectory, v9Flags.federatedDirectoryEnabled),
  }
}

function parseBooleanOverride(value: string | null | undefined, fallback: boolean): boolean {
  if (value === undefined || value === null || value.trim() === '') return fallback
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return fallback
}
