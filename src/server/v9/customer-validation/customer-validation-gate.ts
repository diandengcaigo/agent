import type { V8FeatureFlags } from '@/config/v8-features'
import type { V9FeatureFlags } from '@/config/v9-features'

export interface CustomerValidationGateState {
  v8CommercializationEnabled: boolean
  v8FederationEnabled: boolean
  v9CustomerValidationEnabled: boolean
}

export interface CustomerValidationGateOverrides {
  v8Commercialization?: string | null
  v8Federation?: string | null
  v9CustomerValidation?: string | null
}

export function resolveCustomerValidationGateState(
  v8Flags: Pick<V8FeatureFlags, 'commercializationEnabled' | 'federationEnabled'>,
  v9Flags: Pick<V9FeatureFlags, 'customerValidationEnabled'>,
  overrides?: CustomerValidationGateOverrides,
): CustomerValidationGateState {
  const allowOverrides = process.env.AGENTHUB_V9_GATE_OVERRIDES === 'true'
  if (!allowOverrides) {
    return {
      v8CommercializationEnabled: v8Flags.commercializationEnabled,
      v8FederationEnabled: v8Flags.federationEnabled,
      v9CustomerValidationEnabled: v9Flags.customerValidationEnabled,
    }
  }

  return {
    v8CommercializationEnabled: parseBooleanOverride(overrides?.v8Commercialization, v8Flags.commercializationEnabled),
    v8FederationEnabled: parseBooleanOverride(overrides?.v8Federation, v8Flags.federationEnabled),
    v9CustomerValidationEnabled: parseBooleanOverride(overrides?.v9CustomerValidation, v9Flags.customerValidationEnabled),
  }
}

function parseBooleanOverride(value: string | null | undefined, fallback: boolean): boolean {
  if (value === undefined || value === null || value.trim() === '') return fallback
  const normalized = value.trim().toLowerCase()
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return fallback
}
