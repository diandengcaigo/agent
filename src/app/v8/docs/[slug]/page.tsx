import { readFile } from 'node:fs/promises'
import path from 'node:path'

import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Markdown } from '@/components/markdown'

import styles from '../../v8-decor.module.css'

const DOCS = {
  'product-vision-draft': {
    title: 'Product Vision Draft',
    path: 'docs/v8/v8-product-vision-draft.md',
    summary: 'V8 Autonomous Enterprise OS 的初始愿景。',
  },
  'evidence-gate': {
    title: 'Evidence Gate',
    path: 'docs/v8/v8-evidence-gate.md',
    summary: '进入 V8 POC 前的最小证据条件。',
  },
  'poc-backlog': {
    title: 'POC Backlog',
    path: 'docs/v8/v8-poc-backlog.md',
    summary: 'V8 的 POC 候选与 keep / kill 规则。',
  },
  'poc-sprint-0-plan': {
    title: 'POC Sprint 0 Plan',
    path: 'docs/v8/v8-poc-sprint-0-plan.md',
    summary: 'Sprint 0 的 keep / kill 实验计划。',
  },
  'poc-sprint-0-results': {
    title: 'POC Sprint 0 Results',
    path: 'docs/v8/v8-poc-sprint-0-results.md',
    summary: 'Sprint 0 的 keep / defer 结果与 closeout。',
  },
  'poc-sprint-1-plan': {
    title: 'POC Sprint 1 Plan',
    path: 'docs/v8/v8-poc-sprint-1-plan.md',
    summary: 'Sprint 1 的 runtime spine 接线计划。',
  },
  'poc-sprint-1-results': {
    title: 'POC Sprint 1 Results',
    path: 'docs/v8/v8-poc-sprint-1-results.md',
    summary: 'Sprint 1 的 runtime spine freeze 结果。',
  },
  'master-execution-plan': {
    title: 'Master Execution Plan',
    path: 'docs/v8/v8-master-execution-plan.md',
    summary: 'V8 的激活门禁、任务顺序和实施总纲。',
  },
  'activation-record': {
    title: 'Activation Record',
    path: 'docs/v8/v8-activation-record.md',
    summary: 'V8 激活基线、分支和台账结果。',
  },
  'implementation-ledger': {
    title: 'Implementation Ledger',
    path: 'docs/v8/v8-implementation-ledger.md',
    summary: '6 个 V8 OpenSpec 的工作包映射。',
  },
  'validation-ledger': {
    title: 'Validation Ledger',
    path: 'docs/v8/v8-validation-ledger.md',
    summary: 'V8 的基线验证和门禁结果。',
  },
  'risk-register': {
    title: 'Risk Register',
    path: 'docs/v8/v8-risk-register.md',
    summary: 'V8 的激活与实施风险台账。',
  },
  'release-note': {
    title: 'Release Note',
    path: 'docs/v8/v8-release-note.md',
    summary: 'V8 当前发布姿态与范围。 ',
  },
  'release-manifest': {
    title: 'Release Manifest',
    path: 'docs/v8/v8-release-manifest.md',
    summary: 'V8 能力、阶段与证据清单。',
  },
  'release-record': {
    title: 'Release Record',
    path: 'docs/v8/v8-release-record.md',
    summary: 'V8 签发前的记录与签字位。',
  },
  'customer-ready-pack': {
    title: 'Customer-Ready Pack',
    path: 'docs/v8/v8-customer-ready-pack.md',
    summary: '客户交付包与 GA 门禁。',
  },
  'ops-runbook': {
    title: 'Ops Runbook',
    path: 'docs/v8/v8-ops-runbook.md',
    summary: '启动、健康检查、支持与回滚。',
  },
  'upgrade-guide': {
    title: 'Upgrade Guide',
    path: 'docs/v8/v8-upgrade-guide.md',
    summary: 'V7→V8 升级与回退。',
  },
  'security-guide': {
    title: 'Security Guide',
    path: 'docs/v8/v8-security-guide.md',
    summary: '默认关闭、策略、审计与数据边界。',
  },
  'onboarding-kit': {
    title: 'Onboarding Kit',
    path: 'docs/v8/v8-onboarding-kit.md',
    summary: '试点客户和合作伙伴接入指南。',
  },
  'federation-overview': {
    title: 'Federation Overview',
    path: 'docs/v8/v8-federation-overview.md',
    summary: 'V8 联邦与合作伙伴边界。',
  },
  'customer-ready-artifact-chain': {
    title: 'Customer-Ready Artifact Chain',
    path: 'docs/v8/v8-customer-ready-artifact-chain.md',
    summary: '封装好的文档链与待捕获包。',
  },
  'upgrade-rollback-rehearsal': {
    title: 'Upgrade / Rollback Rehearsal',
    path: 'docs/v8/v8-upgrade-rollback-rehearsal.md',
    summary: '升级和回滚演练结果。',
  },
  'partner-onboarding-evidence': {
    title: 'Partner Onboarding Evidence',
    path: 'docs/v8/v8-partner-onboarding-evidence.md',
    summary: '信任域、结算、认证和接入证据。',
  },
  'federation-runtime-hardening': {
    title: 'Federation Runtime Hardening',
    path: 'docs/v8/v8-federation-runtime-hardening.md',
    summary: '联邦运行时加固说明。',
  },
  'signed-package-archive': {
    title: 'Signed Package Archive',
    path: 'docs/v8/v8-signed-package-archive.md',
    summary: '最后的 GA 封装包与校验信息。',
  },
  'ga-tag': {
    title: 'GA Tag',
    path: 'docs/v8/v8-ga-tag.md',
    summary: 'v8.0.0 最终发布标签。',
  },
  'final-release-summary': {
    title: 'Final Release Summary',
    path: 'docs/v8/v8-final-release-summary.md',
    summary: 'V8 最终签发与归档总结。',
  },
  'ga-closeout-plan': {
    title: 'GA Closeout Plan',
    path: 'docs/v8/v8-ga-closeout-plan.md',
    summary: 'V8 GA 收口路线、开放项和签发条件。',
  },
} as const

type DocSlug = keyof typeof DOCS

async function readDocMarkdown(relativePath: string): Promise<string> {
  const fullPath = path.join(process.cwd(), relativePath)
  return readFile(fullPath, 'utf8')
}

export default async function V8DocPage({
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
    <div className="relative min-h-screen overflow-x-hidden bg-[#061018] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-6xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(103,186,255,.16),transparent_25%),radial-gradient(circle_at_bottom_left,rgba(126,34,206,.12),transparent_28%)]" />
          <div className="relative px-6 py-7 lg:px-8 lg:py-8">
            <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.24em] text-slate-400">
              <span>V8 docs</span>
              <span className="h-px w-10 bg-white/10" />
              <span className="text-sky-200">markdown正文</span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
              <div>
                <h1 className="max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
                  {doc.title}
                </h1>
                <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">{doc.summary}</p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/v8/docs"
                    className="inline-flex items-center justify-center rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18"
                  >
                    Back to docs hub
                  </Link>
                  <Link
                    href="/v8"
                    className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                  >
                    Open V8 control center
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
              <Markdown className="text-slate-200">{markdown}</Markdown>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
