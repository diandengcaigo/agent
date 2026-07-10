import { notFound } from 'next/navigation'

const DOCS = {
  'release-note': {
    title: 'Release Note',
    path: 'docs/v7/v7-release-note.md',
    summary: 'V7.0 GA 的发布摘要、范围和限制。',
  },
  'release-record': {
    title: 'Release Record',
    path: 'docs/v7/v7-release-record.md',
    summary: '验证记录、签收和残余风险。',
  },
  'customer-ready-pack': {
    title: 'Customer-Ready Pack',
    path: 'docs/v7/v7-customer-ready-pack.md',
    summary: '客户交付包、安装、升级和支持入口。',
  },
  'ops-runbook': {
    title: 'Ops Runbook',
    path: 'docs/v7/v7-ops-runbook.md',
    summary: '启动、健康检查、监控和回滚。',
  },
  'upgrade-guide': {
    title: 'Upgrade Guide',
    path: 'docs/v7/v7-upgrade-guide.md',
    summary: 'V6→V7 升级、兼容与回退。',
  },
  'security-guide': {
    title: 'Security Guide',
    path: 'docs/v7/v7-security-guide.md',
    summary: '默认关闭、审计、身份与合规。',
  },
  'onboarding-kit': {
    title: 'Onboarding Kit',
    path: 'docs/v7/v7-onboarding-kit.md',
    summary: '首次验证、合作伙伴接入和交接。',
  },
  'federation-overview': {
    title: 'Federation Overview',
    path: 'docs/v7/v7-federation-overview.md',
    summary: '联邦产品形态、入口和支持边界。',
  },
  'release-manifest': {
    title: 'Release Manifest',
    path: 'docs/v7/v7-release-manifest.md',
    summary: 'V7 各能力的发布范围、阶段和证据清单。',
  },
} as const

type DocSlug = keyof typeof DOCS

export default async function V7DocPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const doc = DOCS[slug as DocSlug]

  if (!doc) {
    notFound()
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">V7 docs</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{doc.title}</h1>
        <p className="mt-3 text-muted-foreground">{doc.summary}</p>

        <div className="mt-6 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          Source file: <span className="font-mono">{doc.path}</span>
        </div>
      </div>
    </div>
  )
}
