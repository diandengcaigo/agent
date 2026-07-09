import { V6_FEATURES, type V6FeatureName } from '@/config/v6-features'

interface FeatureCard {
  feature: V6FeatureName
  href: string
  label: string
  description: string
}

const FEATURE_CARDS: FeatureCard[] = [
  {
    feature: 'agentNetwork',
    href: '/v6/agents',
    label: 'Agent Network',
    description: 'Agent 注册、发现、委派、审计 — 构建去中心化的 Agent 协作网络。',
  },
  {
    feature: 'contextFabric',
    href: '/v6/context',
    label: 'Context Fabric',
    description: '跨会话、跨 Agent 的上下文编织层，实现持久化记忆与状态共享。',
  },
  {
    feature: 'autonomyGuard',
    href: '/v6/guard',
    label: 'Autonomy Guard',
    description: '自主性安全护栏 — 权限控制、操作审计、边界约束。',
  },
  {
    feature: 'replayCausality',
    href: '/v6/replay',
    label: 'Replay / Causality',
    description: '事件溯源与因果回放 — 追踪每一次 Agent 决策的完整链条。',
  },
  {
    feature: 'workflow3',
    href: '/v6/workflows',
    label: 'Workflow 3.0',
    description: '第三代工作流引擎 — DAG 编排、条件分支、人工审批节点。',
  },
  {
    feature: 'governance2',
    href: '/v6/governance',
    label: 'Governance 2.0',
    description: '治理升级 — 策略即代码、合规检查、多租户管理。',
  },
  {
    feature: 'gitopsDelivery',
    href: '/v6/gitops',
    label: 'GitOps Delivery',
    description: 'GitOps 持续交付 — 声明式部署、环境同步、回滚管理。',
  },
  {
    feature: 'finops3',
    href: '/v6/cost',
    label: 'FinOps 3.0',
    description: '成本管控与优化 — 预算追踪、资源计费、费用分摊。',
  },
  {
    feature: 'marketplace3',
    href: '/v6/marketplace',
    label: 'Marketplace 3.0',
    description: 'Agent 市场 — 发现、安装、发布第三方 Agent 与插件。',
  },
]

export default function V6Page() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">V6 能力总览</h1>
        <p className="mt-2 text-muted-foreground">
          AgentHub V6 带来了 9 项核心能力升级，覆盖 Agent 网络、上下文、治理与交付全链路。
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURE_CARDS.map((card) => {
          const enabled = V6_FEATURES[card.feature]
          return (
            <a
              key={card.feature}
              href={card.href}
              className="group rounded-xl border bg-card p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <h2 className="text-lg font-semibold group-hover:text-primary">
                  {card.label}
                </h2>
                <span
                  className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    enabled
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {enabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{card.description}</p>
            </a>
          )
        })}
      </div>
    </div>
  )
}
