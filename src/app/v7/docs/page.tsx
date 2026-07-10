import Link from 'next/link'

const DOCS = [
  { href: '/v7/docs/release-note', title: 'Release Note', description: 'V7.0 GA 发布摘要。' },
  { href: '/v7/docs/release-record', title: 'Release Record', description: '验证与签收记录。' },
  {
    href: '/v7/docs/customer-ready-pack',
    title: 'Customer-Ready Pack',
    description: '客户交付包和 GA 退出条件。',
  },
  { href: '/v7/docs/ops-runbook', title: 'Ops Runbook', description: '启动、健康检查、回滚。' },
  { href: '/v7/docs/upgrade-guide', title: 'Upgrade Guide', description: 'V6→V7 升级与回退。' },
  { href: '/v7/docs/security-guide', title: 'Security Guide', description: '默认关闭、审计与边界。' },
  { href: '/v7/docs/onboarding-kit', title: 'Onboarding Kit', description: '首次验证与交接清单。' },
  {
    href: '/v7/docs/federation-overview',
    title: 'Federation Overview',
    description: '联邦能力、合作伙伴和结算概览。',
  },
  {
    href: '/v7/docs/release-manifest',
    title: 'Release Manifest',
    description: 'V7 能力、阶段和证据清单。',
  },
  { href: '/v7/flags', title: 'Flags Registry', description: 'V7 开关默认态和当前值。' },
] as const

export default function V7DocsPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">V7 Docs Hub</h1>
        <p className="mt-2 text-muted-foreground">
          V7 customer-delivery 的文档入口。
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {DOCS.map((doc) => (
          <Link
            key={doc.href}
            href={doc.href}
            className="rounded-xl border bg-card p-5 shadow-sm transition hover:shadow-md"
          >
            <h2 className="text-lg font-semibold">{doc.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{doc.description}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
