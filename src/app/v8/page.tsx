import Link from 'next/link'

import { V8HeroPanel, V8SectionPanel, V8Shell } from './v8-ui'

const GOALS = [
  {
    label: 'Evidence gate',
    description: 'V8 只在客户证据、支持数据和架构评审都齐了以后进入 POC。',
    status: 'ready',
  },
  {
    label: 'Discovery first',
    description: '先做问题空间、用户故事和 keep / kill，再做能力开发。',
    status: 'ready',
  },
  {
    label: 'Open-source reuse',
    description: '优先复用 Backstage、Temporal、OpenTelemetry、promptfoo、OPA、OpenFGA、KEDA。',
    status: 'ready',
  },
  {
    label: 'Customer evidence',
    description: '至少两个试点环境、一个联邦伙伴端到端路径和可查询的支持/成本数据。',
    status: 'ready',
  },
  {
    label: 'GA guardrail',
    description: '默认关闭、逐阶段释放、签发证据和回滚路径都必须可验证。',
    status: 'ready',
  },
] as const

const WORKPACKAGES = [
  { id: 'WP0', title: 'Product vision and RFC', note: 'V8 定位、非目标、威胁模型、里程碑与淘汰条件。', state: 'sealed' },
  { id: 'WP1', title: 'AI workforce catalog', note: 'Agent 目录、所有权、技能、履历、成本与信任。', state: 'keep' },
  { id: 'WP2', title: 'Goal-to-portfolio', note: 'Goal → Program → Project → Task Graph 的编排主线。', state: 'keep' },
  { id: 'WP3', title: 'Controlled self-improvement', note: 'Trace/Eval → Proposal → Sandbox → Approval → Canary。', state: 'defer' },
  { id: 'WP4', title: 'Organizational memory', note: '版本、血缘、权限、保留、删除与冲突治理。', state: 'keep' },
  { id: 'WP5', title: 'Enterprise digital twin', note: '模拟、容量、失败场景、成本预测和恢复预演。', state: 'defer' },
  { id: 'WP6', title: 'Continuous compliance', note: '策略、审计、供应链、证据包与客户可交付材料。', state: 'keep' },
  { id: 'WP7', title: 'Human-agent workspace', note: '把团队协作、审批、评论和交付物放在同一工作台。', state: 'after freeze' },
  { id: 'WP8', title: 'Skill evolution', note: '技能模板、版本、评测、回滚和灰度发布。', state: 'after freeze' },
  { id: 'WP9', title: 'Industry packs', note: '面向行业的解决方案包与商业化打包。', state: 'later' },
  { id: 'WP10', title: 'Commercialization', note: '试点、套餐、许可、支持和结算。', state: 'later' },
  { id: 'WP11', title: 'Release hardening', note: 'RC、GA、维护线、升级、回滚和支持体系。', state: 'sealed' },
] as const

const MILESTONES = [
  { stage: 'Discovery', note: '完成 V8 Product Vision Draft / Evidence Gate / POC Backlog。' },
  { stage: 'POC Sprint 0', note: '验证 6 个高风险假设，给出 keep / kill。' },
  { stage: 'POC Sprint 1', note: '建立 V8 runtime spine 与迁移方案。' },
  { stage: 'alpha.1', note: 'Workforce Catalog 与 Goal-to-Portfolio 可见。' },
  { stage: 'alpha.2', note: 'Self-improvement 与 Organizational Memory 受控释放。' },
  { stage: 'beta.1', note: 'Digital Twin 与 Continuous Compliance 可试点。' },
  { stage: 'beta.2', note: 'Industry Packs 与 Commercialization 成形。' },
  { stage: 'rc.1', note: '全链路回归、安全审计、支持包和签发材料冻结。' },
  { stage: 'v8.0.0 GA', note: '签名客户包、维护线和客户支持机制发布。' },
] as const

const EXECUTION_BOARD = [
  {
    title: 'Current phase',
    value: 'GA complete',
    note: 'release signed, archive published, tag sealed.',
    href: '/v8/poc',
  },
  {
    title: 'Next gate',
    value: 'Archive reference',
    note: 'post-GA only: reference, maintenance, and support.',
    href: '/v8/poc/sprint-0',
  },
  {
    title: 'Freeze line',
    value: 'Signed record',
    note: 'release record is signed and sealed.',
    href: '/v8/poc/sprint-1',
  },
  {
    title: 'Customer ready',
    value: 'Sealed bundle',
    note: 'customer pack, archive, and tag are published.',
    href: '/v8/docs/customer-ready-pack',
  },
] as const

const CLOSEOUT_LANES = [
  { title: 'Release record', value: 'signed', note: '把阶段记录和签字位封成参考态。', href: '/v8/docs/release-record' },
  { title: 'Closeout plan', value: 'sealed', note: '把 Sprint、证据、回滚和收口串成归档链。', href: '/v8/docs/ga-closeout-plan' },
  { title: 'Customer pack', value: 'sealed bundle', note: '把客户可交付材料封装成包。', href: '/v8/docs/customer-ready-pack' },
  { title: 'Rehearsal', value: 'complete', note: '把迁移与回退演练写成结果。', href: '/v8/docs/upgrade-rollback-rehearsal' },
  { title: 'Signed archive', value: 'published bundle', note: '把最终封装包、校验和 provenance 固化。', href: '/v8/docs/signed-package-archive' },
  { title: 'GA tag', value: 'v8.0.0', note: '把最终发布锚点固定成不可变标签。', href: '/v8/docs/ga-tag' },
] as const

function stateClass(status: 'ready' | 'pending') {
  return status === 'ready'
    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
    : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
}

export default function V8Page() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="V8 delivery control center"
        title="把 V8 做成一个"
        titleAccent="已签发的企业操作系统"
        summary="V8 的 runtime、customer-ready pack、signed archive 和 GA tag 都已经在文档层封装完毕。Sprint 0 的 keep / defer 结果、Sprint 1 的 runtime spine freeze 和 federation hardening 证据链也已接入。"
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/v8/poc"
        secondaryLabel="Open V8 POC hub"
        metrics={[
          { label: 'Evidence', value: 'sealed', hint: 'customer + partner' },
          { label: 'POCs', value: '6', hint: 'kept and recorded' },
          { label: 'Flags', value: 'released', hint: 'signoff complete' },
        ]}
        sideTitle="Release signals"
        sideItems={['证据、收口、签发都已完成。', 'POC Sprint 0 / 1 结果已接入 docs hub。', 'GA archive、tag 和 hardening 链已在路径中。']}
        sideStats={[
          { label: 'Baseline', value: 'V8.0.0', hint: 'signed reference' },
          { label: 'Mode', value: 'Delivery', hint: 'post-GA reference' },
          { label: 'Target', value: 'Maintenance', hint: 'archive only' },
        ]}
      />

      <V8SectionPanel
        kicker="Gate ledger"
        title="Evidence gate"
        summary="V8 现在以 signed reference 的姿态展示：证据、签发、归档和维护已经连通。"
      >
        <div className="grid gap-3">
          {GOALS.map((goal, index) => (
            <div key={goal.label} className={`rounded-2xl border px-4 py-3 ${stateClass(goal.status)}`}>
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-current/25 bg-black/15 text-xs font-semibold">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="font-medium">{goal.label}</div>
                </div>
                <span className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                  {goal.status}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-current/90 opacity-90">{goal.description}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="POC"
        title="Sprint entry points"
        summary="POC 的入口仍然保留，方便回看 Sprint 0 / 1 的执行轨迹和证据来源。"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Link href="/v8/poc/sprint-0" className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8">
            <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Sprint 0</div>
            <h3 className="mt-1 text-lg font-semibold text-white">POC Sprint 0</h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              验证 6 个高风险技术假设，输出 keep / kill 和最小可运行证据。
            </p>
          </Link>
          <Link href="/v8/poc/sprint-1" className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8">
            <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Sprint 1</div>
            <h3 className="mt-1 text-lg font-semibold text-white">POC Sprint 1</h3>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              把通过的 POC 接入统一身份、权限、事件、Trace、Cost 与审计 spine。
            </p>
          </Link>
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Execution"
        title="Execution board"
        summary="把当前阶段、下一道门禁和客户交付线放在同一块看板上，作为 post-GA 参考。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {EXECUTION_BOARD.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.title}</div>
              <div className="mt-2 text-lg font-semibold text-white">{item.value}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="GA closeout"
        title="Closeout lanes"
        summary="GA 最后一段收口已经完成，这里保留的是签发、客户包、演练和 archive/tag 入口。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CLOSEOUT_LANES.map((lane) => (
            <Link
              key={lane.title}
              href={lane.href}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{lane.title}</div>
              <div className="mt-2 text-lg font-semibold text-white">{lane.value}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{lane.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.028))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Plan</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Work packages</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">把 V8 拆成可以逐个释放、逐个收口的工作包。</p>
            </div>
            <Link href="/v8/docs/release-manifest" className="text-sm font-medium text-sky-200 underline-offset-4 hover:underline">
              Release manifest
            </Link>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {WORKPACKAGES.map((item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.id}</div>
                    <h3 className="mt-1 text-base font-semibold text-white">{item.title}</h3>
                  </div>
                  <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                    {item.state}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
              </div>
            ))}
          </div>
        </section>

        <V8SectionPanel
          kicker="Discovery"
          title="Milestone chain"
          summary="从 discovery 到 GA 的 release train 先被写清楚，再逐阶段执行。"
          className="mt-0"
        >
          <div className="grid gap-3">
            {MILESTONES.map((item, index) => (
              <div key={item.stage} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
                  {String(index + 1).padStart(2, '0')} / {item.stage}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-100">{item.note}</p>
              </div>
            ))}
          </div>
        </V8SectionPanel>
      </div>

      <V8SectionPanel
        kicker="Delivery"
        title="What GA should mean"
        summary="V8 GA 不只是代码完成，而是客户能独立装、独立看、独立用、独立升级和回滚。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['Customer install', 'Docker / Helm / desktop / support bundle'],
            ['Workspace', 'Goal, portfolio, project, task, memory, eval'],
            ['Governance', 'Policy, approval, audit, cost, support'],
            ['Federation', 'Partner onboarding, trust, settlement, evidence'],
          ].map(([title, text]) => (
            <div key={title} className="rounded-2xl border border-white/10 bg-black/20 p-4">
              <div className="text-sm font-semibold text-white">{title}</div>
              <p className="mt-2 text-sm leading-6 text-slate-300">{text}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}
