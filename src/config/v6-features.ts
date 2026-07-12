export type V6FeatureState = 'released'

export interface V6FeatureDefinition {
  name: V6FeatureName
  label: string
  description: string
  href?: string
  env: string
  stage: string
  state: V6FeatureState
}

function readV6Flag(name: string, defaultValue = false): boolean {
  const value = process.env[name]

  if (value == null || value.trim() === '') {
    return defaultValue
  }

  return !['false', '0', 'off'].includes(value.toLowerCase())
}

export const V6_FEATURES = {
  agentNetwork: readV6Flag('FEATURE_AGENT_NETWORK'),
  contextFabric: readV6Flag('FEATURE_CONTEXT_FABRIC'),
  autonomyGuard: readV6Flag('FEATURE_AUTONOMY_GUARD'),
  replayCausality: readV6Flag('FEATURE_REPLAY_CAUSALITY'),
  workflow3: readV6Flag('FEATURE_WORKFLOW_3'),
  governance2: readV6Flag('FEATURE_GOVERNANCE_2'),
  gitopsDelivery: readV6Flag('FEATURE_GITOPS_DELIVERY'),
  finops3: readV6Flag('FEATURE_FINOPS_3'),
  marketplace3: readV6Flag('FEATURE_MARKETPLACE_3'),
} as const

export const V6_FEATURE_CATALOG: V6FeatureDefinition[] = [
  {
    name: 'agentNetwork',
    label: 'Agent Network',
    description: 'Agent 注册、发现、委派、审计，构建可控的协作网络。',
    href: '/v6/agents',
    env: 'FEATURE_AGENT_NETWORK',
    stage: 'P1',
    state: 'released',
  },
  {
    name: 'contextFabric',
    label: 'Context Fabric',
    description: '跨会话、跨 Agent 的上下文编织与状态共享。',
    href: '/v6/context',
    env: 'FEATURE_CONTEXT_FABRIC',
    stage: 'P1',
    state: 'released',
  },
  {
    name: 'autonomyGuard',
    label: 'Autonomy Guard',
    description: '自主性安全护栏，覆盖权限、审计与边界控制。',
    href: '/v6/guard',
    env: 'FEATURE_AUTONOMY_GUARD',
    stage: 'P1',
    state: 'released',
  },
  {
    name: 'replayCausality',
    label: 'Replay / Causality',
    description: '事件溯源与因果回放，追踪每一次决策链条。',
    href: '/v6/replay',
    env: 'FEATURE_REPLAY_CAUSALITY',
    stage: 'P2',
    state: 'released',
  },
  {
    name: 'workflow3',
    label: 'Workflow 3.0',
    description: '第三代工作流引擎，支持 DAG、分支与人工审批。',
    href: '/v6/workflows',
    env: 'FEATURE_WORKFLOW_3',
    stage: 'P2',
    state: 'released',
  },
  {
    name: 'governance2',
    label: 'Governance 2.0',
    description: '策略即代码、多租户治理与合规检查。',
    href: '/v6/governance',
    env: 'FEATURE_GOVERNANCE_2',
    stage: 'P3',
    state: 'released',
  },
  {
    name: 'gitopsDelivery',
    label: 'GitOps Delivery',
    description: '声明式交付、环境同步与回滚管理。',
    href: '/v6/gitops',
    env: 'FEATURE_GITOPS_DELIVERY',
    stage: 'P3',
    state: 'released',
  },
  {
    name: 'finops3',
    label: 'FinOps 3.0',
    description: '预算追踪、资源计费与费用分摊。',
    href: '/v6/cost',
    env: 'FEATURE_FINOPS_3',
    stage: 'P2',
    state: 'released',
  },
  {
    name: 'marketplace3',
    label: 'Marketplace 3.0',
    description: 'Agent 市场与第三方插件分发能力。',
    href: '/v6/marketplace',
    env: 'FEATURE_MARKETPLACE_3',
    stage: 'P3',
    state: 'released',
  },
] as const

export type V6FeatureName = keyof typeof V6_FEATURES

export function isV6Enabled(name: V6FeatureName): boolean {
  return V6_FEATURES[name]
}
