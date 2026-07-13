import Link from 'next/link'

import styles from '../v8-decor.module.css'

const DOCS = [
  { href: '/v8/docs/product-vision-draft', title: 'Product Vision Draft', description: 'V8 Autonomous Enterprise OS 的初始愿景。' },
  { href: '/v8/docs/evidence-gate', title: 'Evidence Gate', description: '进入 POC 前的最小证据条件。' },
  { href: '/v8/docs/poc-backlog', title: 'POC Backlog', description: '6 个高风险 POC 的 keep / kill 候选。' },
  { href: '/v8/docs/master-execution-plan', title: 'Master Execution Plan', description: 'V8 激活门禁、任务顺序和实施总纲。' },
  { href: '/v8/docs/activation-record', title: 'Activation Record', description: 'V8 激活基线、分支和台账结果。' },
  { href: '/v8/docs/implementation-ledger', title: 'Implementation Ledger', description: '6 个 V8 OpenSpec 的工作包映射。' },
  { href: '/v8/docs/validation-ledger', title: 'Validation Ledger', description: 'V8 的基线验证和门禁结果。' },
  { href: '/v8/docs/risk-register', title: 'Risk Register', description: 'V8 的激活与实施风险台账。' },
  { href: '/v8/docs/poc-sprint-0-plan', title: 'POC Sprint 0 Plan', description: 'Sprint 0 的 keep / kill 实验计划。' },
  { href: '/v8/docs/poc-sprint-0-results', title: 'POC Sprint 0 Results', description: 'Sprint 0 的 keep / defer 结果。' },
  { href: '/v8/docs/poc-sprint-1-plan', title: 'POC Sprint 1 Plan', description: 'Sprint 1 的 runtime spine 接线计划。' },
  { href: '/v8/docs/poc-sprint-1-results', title: 'POC Sprint 1 Results', description: 'Sprint 1 的 runtime spine 冻结结果。' },
  { href: '/v8/docs/release-note', title: 'Release Note', description: 'V8 当前发布姿态与范围说明。' },
  { href: '/v8/docs/release-manifest', title: 'Release Manifest', description: '能力阶段与证据清单。' },
  { href: '/v8/docs/release-record', title: 'Release Record', description: '最终签发前的追踪记录。' },
  { href: '/v8/docs/customer-ready-pack', title: 'Customer-Ready Pack', description: '客户交付包、支持包和 GA 门禁。' },
  { href: '/v8/docs/ops-runbook', title: 'Ops Runbook', description: '启动、健康检查、支持和回滚。' },
  { href: '/v8/docs/upgrade-guide', title: 'Upgrade Guide', description: 'V7→V8 升级与回退。' },
  { href: '/v8/docs/security-guide', title: 'Security Guide', description: '默认关闭、策略、审计与数据边界。' },
  { href: '/v8/docs/onboarding-kit', title: 'Onboarding Kit', description: '试点客户和合作伙伴首次接入指南。' },
  { href: '/v8/docs/federation-overview', title: 'Federation Overview', description: 'V8 联邦与合作伙伴边界。' },
  { href: '/v8/docs/customer-ready-artifact-chain', title: 'Customer-Ready Artifact Chain', description: '封装好的文档链与待捕获包。' },
  { href: '/v8/docs/upgrade-rollback-rehearsal', title: 'Upgrade / Rollback Rehearsal', description: '升级和回滚演练结果。' },
  { href: '/v8/docs/partner-onboarding-evidence', title: 'Partner Onboarding Evidence', description: '信任域、结算、认证和接入证据。' },
  { href: '/v8/docs/federation-runtime-hardening', title: 'Federation Runtime Hardening', description: '联邦运行时加固说明。' },
  { href: '/v8/docs/signed-package-archive', title: 'Signed Package Archive', description: '最后的 GA 封装包与校验信息。' },
  { href: '/v8/docs/ga-tag', title: 'GA Tag', description: 'v8.0.0 最终发布标签。' },
  { href: '/v8/docs/final-release-summary', title: 'Final Release Summary', description: 'V8 最终签发与归档总结。' },
  { href: '/v8/docs/ga-closeout-plan', title: 'GA Closeout Plan', description: 'V8 GA 收口与签发条件。' },
] as const

export default function V8DocsPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#061018] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
          <div className="relative grid gap-8 px-6 py-7 lg:grid-cols-[1.08fr_0.92fr] lg:px-8 lg:py-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-300/25 bg-sky-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-sky-100">
                V8 docs hub
              </div>
              <h1 className="mt-5 max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
                V8 的文档页现在是
                <span className="text-sky-200"> release 控制台</span>
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                这里放 V8 的愿景、证据门禁、POC 候选、发布姿态、GA 收口和最终封装动作。
                文档页用于追踪激活、执行和 post-GA 参考，不把单一状态当成唯一真相。
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/v8"
                  className="inline-flex items-center justify-center rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18"
                >
                  Back to V8 control center
                </Link>
                <Link
                  href="/v8/capabilities"
                  className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                >
                  Open V8 work packages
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
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Discovery</div>
                    <div className="mt-2 text-3xl font-semibold text-white">4</div>
                    <div className="mt-1 text-xs text-slate-300">vision / gate / backlog / plan</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">POC</div>
                    <div className="mt-2 text-3xl font-semibold text-white">4</div>
                    <div className="mt-1 text-xs text-slate-300">backlog / plans / results</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Release</div>
                    <div className="mt-2 text-3xl font-semibold text-white">22</div>
                    <div className="mt-1 text-xs text-slate-300">manifest / pack / ops / archive / activation</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.03))] p-4">
                <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Shortcuts</div>
                <div className="mt-4 grid gap-2">
                  <Link href="/v8/docs/evidence-gate" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Evidence gate
                  </Link>
                  <Link href="/v8/docs/poc-backlog" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    POC backlog
                  </Link>
                  <Link href="/v8/docs/poc-sprint-0-plan" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Sprint 0 plan
                  </Link>
                  <Link href="/v8/docs/poc-sprint-0-results" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Sprint 0 results
                  </Link>
                  <Link href="/v8/docs/poc-sprint-1-plan" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Sprint 1 plan
                  </Link>
                  <Link href="/v8/docs/poc-sprint-1-results" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Sprint 1 results
                  </Link>
                  <Link href="/v8/docs/master-execution-plan" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Master execution plan
                  </Link>
                  <Link href="/v8/docs/activation-record" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Activation record
                  </Link>
                  <Link href="/v8/docs/implementation-ledger" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Implementation ledger
                  </Link>
                  <Link href="/v8/docs/validation-ledger" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Validation ledger
                  </Link>
                  <Link href="/v8/docs/risk-register" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Risk register
                  </Link>
                  <Link href="/v8/docs/release-manifest" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Release manifest
                  </Link>
                  <Link href="/v8/docs/ga-closeout-plan" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Closeout plan
                  </Link>
                  <Link href="/v8/docs/signed-package-archive" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Signed archive
                  </Link>
                  <Link href="/v8/docs/ga-tag" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    GA tag
                  </Link>
                  <Link href="/v8/docs/final-release-summary" className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                    Final summary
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
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">V8 文档入口</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                先把 V8 的愿景、门禁和收口文档做成一个可读、可追踪的控制台，再按 Gate 往前推进。
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DOCS.map((doc, index) => (
              <Link
                key={doc.href}
                href={doc.href}
                className="group rounded-[1.5rem] border border-white/10 bg-white/5 p-5 shadow-[0_14px_40px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8 hover:shadow-[0_24px_60px_rgba(0,0,0,.3)]"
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

        <section className="mt-8 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Functional surfaces</div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">V8 live capability入口</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              这些页面直接落到 live project、skill、routing、settlement 和 policy 数据，不再只是文档说明。
            </p>
          </div>

              <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {[
                  ['/v8/improvements', 'Controlled self-improvement'],
                  ['/v8/memory', 'Organizational memory'],
                  ['/v8/simulation', 'Enterprise digital twin'],
                  ['/v8/compliance', 'Continuous compliance'],
                  ['/v8/workspace', 'Human-agent workspace'],
                  ['/v8/skills', 'Skill evolution'],
                  ['/v8/industry-packs', 'Industry packs'],
                  ['/v8/commercialization', 'Commercialization'],
                ].map(([href, label]) => (
              <Link key={href} href={href} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10">
                {label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
