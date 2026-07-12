import Link from 'next/link'

import styles from '../v7-decor.module.css'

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
  {
    href: '/v7/docs/customer-ready-artifact-chain',
    title: 'Customer-Ready Artifact Chain',
    description: '已封装的客户交付文档链。',
  },
  {
    href: '/v7/docs/upgrade-rollback-rehearsal',
    title: 'Upgrade / Rollback Rehearsal',
    description: '升级与回滚演练证据。',
  },
  {
    href: '/v7/docs/partner-onboarding-evidence',
    title: 'Partner Onboarding Evidence',
    description: '合作伙伴接入、结算和认证证据。',
  },
  {
    href: '/v7/docs/federation-runtime-hardening',
    title: 'Federation Runtime Hardening',
    description: '联邦运行时硬化收口说明。',
  },
  {
    href: '/v7/docs/ga-closeout-plan',
    title: 'GA Closeout Plan',
    description: '最终收口路线、开放项和签发条件。',
  },
  { href: '/v7/flags', title: 'Flags Registry', description: 'V7 开关默认态和当前值。' },
] as const

export default function V7DocsPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06101c] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
          <div className="relative grid gap-8 px-6 py-7 lg:grid-cols-[1.08fr_0.92fr] lg:px-8 lg:py-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-amber-200">
                Docs hub
              </div>
              <h1 className="mt-5 max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
                文档页也要像
                <span className="text-amber-200"> runtime 面板</span>
                一样好扫读
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                这里把 release note、release record、runbook、升级、安全和交接材料放到同一张控制台上，
                让用户先看见入口，再深入正文。
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/v7"
                  className="inline-flex items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/12 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/18"
                >
                  Back to control center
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
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Coverage</span>
                  <span className="rounded-full border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200">
                    {DOCS.length} docs
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">GA</div>
                    <div className="mt-2 text-3xl font-semibold text-white">9</div>
                    <div className="mt-1 text-xs text-slate-300">delivery docs</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Ops</div>
                    <div className="mt-2 text-3xl font-semibold text-white">2</div>
                    <div className="mt-1 text-xs text-slate-300">runbooks</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Policy</div>
                    <div className="mt-2 text-3xl font-semibold text-white">4</div>
                    <div className="mt-1 text-xs text-slate-300">guides</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.03))] p-4">
                <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Shortcuts</div>
                <div className="mt-4 grid gap-2">
                  <Link href="/v7/docs/release-manifest" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Release manifest
                  </Link>
                  <Link href="/v7/docs/customer-ready-artifact-chain" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Artifact chain
                  </Link>
                  <Link href="/v7/docs/release-note" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Release note
                  </Link>
                  <Link href="/v7/docs/upgrade-rollback-rehearsal" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Rehearsal
                  </Link>
                  <Link href="/v7/docs/partner-onboarding-evidence" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Partner evidence
                  </Link>
                  <Link href="/v7/docs/ops-runbook" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Ops runbook
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Docs inventory</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">文档入口</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                用统一的深色卡片把客户交付材料、运维、升级、安全和联邦概览串起来。
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DOCS.map((doc, index) => (
              <Link
                key={doc.href}
                href={doc.href}
                className="group rounded-[1.5rem] border border-white/10 bg-white/5 p-5 shadow-[0_14px_40px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-1 hover:border-amber-300/25 hover:bg-white/8 hover:shadow-[0_24px_60px_rgba(0,0,0,.3)]"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                      {String(index + 1).padStart(2, '0')}
                    </div>
                    <h3 className="mt-1 text-lg font-semibold text-white">{doc.title}</h3>
                  </div>
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                    open
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{doc.description}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
