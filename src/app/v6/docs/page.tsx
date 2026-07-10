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

export default function V6DocsPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">V6 Docs Hub</h1>
        <p className="mt-2 text-muted-foreground">
          这里汇总 V6 GA 需要的 customer-ready 文档入口。
        </p>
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
