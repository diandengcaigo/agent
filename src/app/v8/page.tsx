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

const FUNCTION_LANES = [
  { id: 'WP2', title: 'Goal-to-portfolio orchestration', note: 'Goal clusters, synthetic program lanes, project DAG, and task execution are wired.', state: 'landed', href: '/v8/portfolio' },
  { id: 'WP3', title: 'Controlled self-improvement', note: 'Live project approvals, rollback, and recovery are wired.', state: 'landed', href: '/v8/improvements' },
  { id: 'WP4', title: 'Organizational memory', note: 'Org-scoped decision and execution memory is exposed through a controlled POC surface.', state: 'preview', href: '/v8/memory' },
  { id: 'WP5', title: 'Enterprise digital twin', note: 'Read-only simulation snapshots and deterministic comparisons are wired.', state: 'preview', href: '/v8/simulation' },
  { id: 'WP6', title: 'Continuous compliance', note: 'Release-readiness policy packs, findings, and evidence packages are wired.', state: 'preview', href: '/v8/compliance' },
  { id: 'WP7', title: 'Human-agent workspace', note: 'Projects, tasks, approvals, artifacts, and recovery are one workspace.', state: 'landed', href: '/v8/workspace' },
  { id: 'WP8', title: 'Skill evolution', note: 'Skill CRUD, import/export, and usage tracking are behind a default-off gate.', state: 'preview', href: '/v8/skills' },
  { id: 'WP9', title: 'Industry packs', note: 'Built-in pack catalog, install lifecycle, and lineage are under a default-off gate.', state: 'preview', href: '/v8/industry-packs' },
  { id: 'WP10', title: 'Commercialization', note: 'Settlement, costs, and budgets are queryable from the runtime.', state: 'controlled preview', href: '/v8/commercialization' },
  { id: 'WP11', title: 'Federation and partner onboarding', note: 'Partner trust, evidence, boundary controls, and restricted credentials are under a default-off gate.', state: 'preview', href: '/v8/federation' },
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

const VALIDATION_BOARD = [
  {
    title: 'Runtime validation',
    value: 'Runtime validated',
    note: 'Partner path, replay/recovery, settlement query, and routing disable all pass.',
    href: '/v8/docs/federation-runtime-hardening',
  },
  {
    title: 'Command',
    value: 'pnpm v8:verify:federation-runtime',
    note: 'Repeatable CLI gate for the live runtime chain.',
    href: '/v8/docs/federation-runtime-hardening',
  },
  {
    title: 'Playwright gate',
    value: 'v8:e2e:federation-runtime',
    note: 'Browser-backed gate on isolated port 3100 and seeded E2E data.',
    href: '/v8/docs/federation-runtime-hardening',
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

function stateClass(status: 'ready' | 'pending' | 'landed' | 'preview') {
  if (status === 'landed') {
    return 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
  }
  if (status === 'preview') {
    return 'border-sky-400/30 bg-sky-500/10 text-sky-200'
  }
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
        titleAccent="runtime validated 的企业操作系统"
        summary="V8 的 runtime 已经跑通真实 partner path、replay/recovery、settlement query 和 auto routing disable。现在 10 个功能面也已经接到真实服务，不再停留在 deferred 说明卡。"
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/v8/poc"
        secondaryLabel="Open V8 POC hub"
        metrics={[
          { label: 'Evidence', value: 'validated', hint: 'customer + partner' },
          { label: 'POCs', value: String(FUNCTION_LANES.length), hint: 'kept and recorded' },
          { label: 'Flags', value: 'runtime on', hint: 'signoff complete' },
        ]}
        sideTitle="Release signals"
        sideItems={['真实 runtime 验证已完成。', '九个功能工作包已连接到 live surface。', 'GA archive、tag 和 hardening 链已在路径中。']}
        sideStats={[
          { label: 'Baseline', value: 'V8.0.0', hint: 'signed reference' },
          { label: 'Mode', value: 'Validated', hint: 'runtime-backed' },
          { label: 'Target', value: 'Maintenance', hint: 'archive only' },
        ]}
      />

      <V8SectionPanel
        kicker="Validation"
        title="Runtime validated entry"
        summary="这条入口明确指向可重复验证命令、Playwright 门禁和实际功能页。"
      >
        <div className="grid gap-4 md:grid-cols-3">
          {VALIDATION_BOARD.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="rounded-[1.5rem] border border-sky-300/15 bg-[linear-gradient(180deg,rgba(125,211,252,.08),rgba(255,255,255,.04))] p-5 transition hover:-translate-y-1 hover:border-sky-300/30 hover:bg-[linear-gradient(180deg,rgba(125,211,252,.12),rgba(255,255,255,.06))]"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.title}</div>
              <div className="mt-2 text-lg font-semibold text-white">{item.value}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Gate ledger"
        title="Evidence gate"
        summary="V8 现在以 runtime validated 的姿态展示：证据、签发、归档、维护和功能入口都已经连通。"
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
        title="Functional surfaces"
        summary="这 6 个工作包现在都能进入真实页面，不再只是计划状态。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {FUNCTION_LANES.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.id}</div>
              <div className="mt-2 text-lg font-semibold text-white">{item.title}</div>
              <div className="mt-2 text-xs uppercase tracking-[0.2em] text-sky-200">{item.state}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="GA closeout"
        title="Closeout lanes"
        summary="GA 最后一段收口已经完成，这里保留的是验证、客户包、演练和 archive/tag 入口。"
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
        <V8SectionPanel
          kicker="Plan"
          title="Work packages"
          summary="把 V8 拆成可以逐个释放、逐个收口的工作包。"
          className="mt-0"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {FUNCTION_LANES.map((item) => (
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
        </V8SectionPanel>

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
