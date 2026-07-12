import Link from 'next/link'

const DOCS = [
  {
    href: '/v6/docs/release-note',
    title: 'Release Note',
    description: 'V6.0 GA 的 release note 入口。',
  },
  {
    href: '/v6/docs/release-record',
    title: 'Release Record',
    description: '验证与签收记录模板。',
  },
  {
    href: '/v6/docs/customer-ready-pack',
    title: 'Customer-Ready Pack',
    description: '客户可交付物总包。',
  },
  {
    href: '/v6/docs/ops-runbook',
    title: 'Ops Runbook',
    description: '启动、健康检查、验证与回滚。',
  },
  {
    href: '/v6/docs/upgrade-guide',
    title: 'Upgrade Guide',
    description: '升级与回退路径。',
  },
  {
    href: '/v6/docs/security-guide',
    title: 'Security Guide',
    description: '默认关闭、审计与权限边界。',
  },
  {
    href: '/v6/docs/onboarding-kit',
    title: 'Onboarding Kit',
    description: '首次验证与交接检查。',
  },
] as const

const CAPABILITIES = [
  { href: '/v6/agents', title: 'Agent Network', description: '注册、发现、委派、审计。' },
  { href: '/v6/context', title: 'Context Fabric', description: '跨会话、跨 Agent 上下文共享。' },
  { href: '/v6/guard', title: 'Autonomy Guard', description: '权限、审计与边界控制。' },
  { href: '/v6/replay', title: 'Replay / Causality', description: '事件溯源与因果回放。' },
  { href: '/v6/workflows', title: 'Workflow 3.0', description: 'DAG、分支与人工审批。' },
  { href: '/v6/governance', title: 'Governance 2.0', description: '策略即代码与合规检查。' },
  { href: '/v6/gitops', title: 'GitOps Delivery', description: '声明式交付、环境同步、回滚。' },
  { href: '/v6/cost', title: 'FinOps 3.0', description: '预算、计费与费用分摊。' },
  { href: '/v6/marketplace', title: 'Marketplace 3.0', description: 'Agent 市场与插件分发。' },
] as const

export default function V6DocsPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">V6 Docs Hub</h1>
        <p className="mt-2 text-muted-foreground">
          这里汇总 V6 GA 需要的 customer-ready 文档入口和已经释放出来的可操作能力页。
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CAPABILITIES.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-xl border bg-card p-5 shadow-sm transition hover:shadow-md">
            <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Capability</div>
            <h2 className="mt-2 text-lg font-semibold">{item.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {DOCS.map((doc) => (
          <Link key={doc.href} href={doc.href} className="rounded-xl border bg-card p-5 shadow-sm transition hover:shadow-md">
            <h2 className="text-lg font-semibold">{doc.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{doc.description}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
