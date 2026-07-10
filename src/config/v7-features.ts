export type V7FeatureState = 'planned' | 'active'

export interface V7FeatureDefinition {
  slug: string
  name: V7FeatureName
  label: string
  description: string
  href: string
  env: string
  stage: string
  state: V7FeatureState
}

function readV7Flag(name: string, defaultValue = false): boolean {
  const value = process.env[name]

  if (value == null || value.trim() === '') {
    return defaultValue
  }

  return !['false', '0', 'off'].includes(value.toLowerCase())
}

export const V7_FEATURES = {
  protocolHub: readV7Flag('FEATURE_V7_PROTOCOL_HUB'),
  agentCards: readV7Flag('FEATURE_V7_AGENT_CARDS'),
  federatedMesh: readV7Flag('FEATURE_V7_FEDERATED_MESH'),
  workloadIdentity: readV7Flag('FEATURE_V7_WORKLOAD_IDENTITY'),
  trustContract: readV7Flag('FEATURE_V7_TRUST_CONTRACT'),
  multiCluster: readV7Flag('FEATURE_V7_MULTICLUSTER'),
  globalEventFabric: readV7Flag('FEATURE_V7_GLOBAL_EVENT_FABRIC'),
  sovereignData: readV7Flag('FEATURE_V7_SOVEREIGN_DATA'),
  protocolLab: readV7Flag('FEATURE_V7_PROTOCOL_LAB'),
  trustedMarketplace: readV7Flag('FEATURE_V7_TRUSTED_MARKETPLACE'),
  settlement: readV7Flag('FEATURE_V7_SETTLEMENT'),
  autoRouter: readV7Flag('FEATURE_V7_AUTO_ROUTER'),
} as const

export const V7_FEATURE_CATALOG: V7FeatureDefinition[] = [
  {
    slug: 'protocol-hub',
    name: 'protocolHub',
    label: 'Protocol Hub',
    description: 'A2A / MCP / OpenAPI 连接发现与版本协商入口。',
    href: '/v7/capabilities/protocol-hub',
    env: 'FEATURE_V7_PROTOCOL_HUB',
    stage: 'pre-rfc',
    state: 'planned',
  },
  {
    slug: 'agent-cards',
    name: 'agentCards',
    label: 'Agent Cards',
    description: '远程 Agent 能力、身份、SLA、版本和认证信息入口。',
    href: '/v7/capabilities/agent-cards',
    env: 'FEATURE_V7_AGENT_CARDS',
    stage: 'alpha.1',
    state: 'planned',
  },
  {
    slug: 'trust-domains',
    name: 'workloadIdentity',
    label: 'Trust Domains',
    description: '信任域、工作负载身份、凭证轮换与撤销入口。',
    href: '/v7/capabilities/trust-domains',
    env: 'FEATURE_V7_WORKLOAD_IDENTITY',
    stage: 'alpha.2',
    state: 'planned',
  },
  {
    slug: 'trust-contract',
    name: 'trustContract',
    label: 'Trust Contract',
    description: '用途、地域、SLA 和权限合同的可解释策略入口。',
    href: '/v7/capabilities/trust-contract',
    env: 'FEATURE_V7_TRUST_CONTRACT',
    stage: 'alpha.2',
    state: 'planned',
  },
  {
    slug: 'federated-mesh',
    name: 'federatedMesh',
    label: 'Federated Mesh',
    description: '跨组织路由、委派链、熔断、回放与灾备入口。',
    href: '/v7/capabilities/federated-mesh',
    env: 'FEATURE_V7_FEDERATED_MESH',
    stage: 'beta.1',
    state: 'planned',
  },
  {
    slug: 'multi-cluster',
    name: 'multiCluster',
    label: 'Multi-Cluster',
    description: '多集群放置、容量、漂移和恢复入口。',
    href: '/v7/capabilities/multi-cluster',
    env: 'FEATURE_V7_MULTICLUSTER',
    stage: 'beta.1',
    state: 'planned',
  },
  {
    slug: 'global-event-fabric',
    name: 'globalEventFabric',
    label: 'Global Event Fabric',
    description: '事件流、消费者、DLQ、Replay 与告警入口。',
    href: '/v7/capabilities/global-event-fabric',
    env: 'FEATURE_V7_GLOBAL_EVENT_FABRIC',
    stage: 'beta.1',
    state: 'planned',
  },
  {
    slug: 'sovereign-data',
    name: 'sovereignData',
    label: 'Sovereign Data',
    description: '数据驻留、最小化、保留、删除与血缘入口。',
    href: '/v7/capabilities/sovereign-data',
    env: 'FEATURE_V7_SOVEREIGN_DATA',
    stage: 'beta.1',
    state: 'planned',
  },
  {
    slug: 'protocol-lab',
    name: 'protocolLab',
    label: 'Protocol Lab',
    description: '内部协议实验室和联邦沙箱入口。',
    href: '/v7/capabilities/protocol-lab',
    env: 'FEATURE_V7_PROTOCOL_LAB',
    stage: 'beta.1',
    state: 'planned',
  },
  {
    slug: 'trusted-marketplace',
    name: 'trustedMarketplace',
    label: 'Trusted Marketplace',
    description: '签名制品、SBOM、认证和撤回入口。',
    href: '/v7/capabilities/trusted-marketplace',
    env: 'FEATURE_V7_TRUSTED_MARKETPLACE',
    stage: 'beta.2',
    state: 'planned',
  },
  {
    slug: 'settlement',
    name: 'settlement',
    label: 'Partner Billing',
    description: '调用量、账单、结算和争议证据入口。',
    href: '/v7/capabilities/settlement',
    env: 'FEATURE_V7_SETTLEMENT',
    stage: 'beta.2',
    state: 'planned',
  },
  {
    slug: 'auto-router',
    name: 'autoRouter',
    label: 'Auto Router',
    description: '路由策略、评测、人工覆盖与回退入口。',
    href: '/v7/capabilities/auto-router',
    env: 'FEATURE_V7_AUTO_ROUTER',
    stage: 'beta.2',
    state: 'planned',
  },
] as const

export type V7FeatureName = keyof typeof V7_FEATURES

export function isV7Enabled(name: V7FeatureName): boolean {
  return V7_FEATURES[name]
}
