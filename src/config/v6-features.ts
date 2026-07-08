export const V6_FEATURES = {
  agentNetwork: process.env.FEATURE_AGENT_NETWORK !== 'false',
  contextFabric: process.env.FEATURE_CONTEXT_FABRIC !== 'false',
  autonomyGuard: process.env.FEATURE_AUTONOMY_GUARD !== 'false',
  replayCausality: true,
  workflow3: true,
  governance2: true,
  gitopsDelivery: true,
  finops3: true,
  marketplace3: true,
} as const

export type V6FeatureName = keyof typeof V6_FEATURES

export function isV6Enabled(name: V6FeatureName): boolean {
  return V6_FEATURES[name]
}
