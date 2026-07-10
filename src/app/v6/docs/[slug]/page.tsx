import { notFound } from 'next/navigation'

const DOC_PAGES = {
  'release-note': {
    title: 'Release Note',
    path: 'docs/v6/v6-release-note.md',
    summary: 'V6.0 GA 的发布摘要和对外可见能力范围。',
  },
  'release-record': {
    title: 'Release Record',
    path: 'docs/v6/v6-release-record.md',
    summary: '验证结果、签收记录和残余风险说明。',
  },
  'customer-ready-pack': {
    title: 'Customer-Ready Pack',
    path: 'docs/v6/v6-customer-ready-pack.md',
    summary: '客户可交付物、GA 退出条件和相关链接。',
  },
  'ops-runbook': {
    title: 'Ops Runbook',
    path: 'docs/v6/v6-ops-runbook.md',
    summary: '启动、健康检查、验证和回滚步骤。',
  },
  'upgrade-guide': {
    title: 'Upgrade Guide',
    path: 'docs/v6/v6-upgrade-guide.md',
    summary: 'V6 升级与回退的最小操作指南。',
  },
  'security-guide': {
    title: 'Security Guide',
    path: 'docs/v6/v6-security-guide.md',
    summary: '默认关闭、审计、权限和 secret 边界。',
  },
  'onboarding-kit': {
    title: 'Onboarding Kit',
    path: 'docs/v6/v6-onboarding-kit.md',
    summary: '首次验证与交接检查清单。',
  },
} as const

type DocSlug = keyof typeof DOC_PAGES

export default async function V6DocPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const doc = DOC_PAGES[slug as DocSlug]

  if (!doc) {
    notFound()
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          V6 docs
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{doc.title}</h1>
        <p className="mt-3 text-muted-foreground">{doc.summary}</p>

        <div className="mt-6 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          Source file: <span className="font-mono">{doc.path}</span>
        </div>
      </div>
    </div>
  )
}
