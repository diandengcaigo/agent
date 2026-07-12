import { readFile } from 'node:fs/promises'
import path from 'node:path'

import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Markdown } from '@/components/markdown'

import styles from '../../v7-decor.module.css'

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
  'customer-ready-artifact-chain': {
    title: 'Customer-Ready Artifact Chain',
    path: 'docs/v7/v7-customer-ready-artifact-chain.md',
    summary: 'V7 已封装的客户交付文档链与待封装制品。',
  },
  'upgrade-rollback-rehearsal': {
    title: 'Upgrade / Rollback Rehearsal',
    path: 'docs/v7/v7-upgrade-rollback-rehearsal.md',
    summary: 'V7 升级与回滚演练、验证和结论。',
  },
  'partner-onboarding-evidence': {
    title: 'Partner Onboarding Evidence',
    path: 'docs/v7/v7-partner-onboarding-evidence.md',
    summary: '合作伙伴接入、信任域、结算和认证证据。',
  },
  'federation-runtime-hardening': {
    title: 'Federation Runtime Hardening',
    path: 'docs/v7/v7-federation-runtime-hardening.md',
    summary: '联邦运行时硬化、证据链和收口结论。',
  },
  'ga-closeout-plan': {
    title: 'GA Closeout Plan',
    path: 'docs/v7/v7-ga-closeout-plan.md',
    summary: 'V7 GA 收口路线、开放项和最终签发条件。',
  },
} as const

type DocSlug = keyof typeof DOCS

async function readDocMarkdown(relativePath: string): Promise<string> {
  const fullPath = path.join(process.cwd(), relativePath)
  return readFile(fullPath, 'utf8')
}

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

  const markdown = await readDocMarkdown(doc.path)

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06101c] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-6xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(216,168,77,.16),transparent_25%),radial-gradient(circle_at_bottom_left,rgba(111,210,140,.12),transparent_28%)]" />
          <div className="relative px-6 py-7 lg:px-8 lg:py-8">
            <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.24em] text-slate-400">
              <span>V7 docs</span>
              <span className="h-px w-10 bg-white/10" />
              <span className="text-amber-200">markdown正文</span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
              <div>
                <h1 className="max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
                  {doc.title}
                </h1>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">{doc.summary}</p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/v7/docs"
                    className="inline-flex items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/12 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/18"
                  >
                    Back to docs hub
                  </Link>
                  <Link
                    href="/v7/capabilities"
                    className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                  >
                    Open capability atlas
                  </Link>
                </div>
              </div>

              <div className="grid gap-4">
                <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Source</div>
                  <div className="mt-2 break-all rounded-2xl border border-white/10 bg-black/20 px-3 py-2 font-mono text-xs text-slate-200">
                    {doc.path}
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.03))] p-4">
                  <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Reading mode</div>
                  <div className="mt-4 grid gap-2 text-sm text-slate-200">
                    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">Full markdown body rendered below</div>
                    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">Code fences keep syntax highlighting</div>
                    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">Links and tables stay readable on dark surface</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
              <Markdown className="text-slate-200">
                {markdown}
              </Markdown>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
