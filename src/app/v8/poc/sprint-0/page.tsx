import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8-ui'

const EXPERIMENTS = [
  {
    title: 'Workforce catalog',
    note: 'keep - Agent 目录、所有权、skills、履历、信任和成本元数据可以统一浏览。',
  },
  {
    title: 'Goal-to-portfolio',
    note: 'keep - Goal → Program → Project → Task Graph 能保留层级、依赖和审批。',
  },
  {
    title: 'Self-improvement',
    note: 'defer - Trace / Eval → Proposal → Approval → Sandbox → Canary 仍需更强的 policy / rollback 证据。',
  },
  {
    title: 'Memory',
    note: 'keep - 记忆版本、血缘、保留和删除可以被记录和回放。',
  },
  {
    title: 'Digital twin',
    note: 'defer - 容量和故障模拟需要更强的 telemetry 和 customer data。',
  },
  {
    title: 'Compliance',
    note: 'keep - 策略、审计和供应链证据已经可拼成可交付包。',
  },
] as const

const OUTCOME_ROWS = [
  ['POC-1', 'keep', 'Workforce catalog enters the core V8 spine.'],
  ['POC-2', 'keep', 'Goal-to-portfolio remains the primary execution graph.'],
  ['POC-3', 'defer', 'Self-improvement stays behind a stronger approval and rollback gate.'],
  ['POC-4', 'keep', 'Memory and lineage move into the runtime spine.'],
  ['POC-5', 'defer', 'Digital twin waits for richer telemetry and capacity data.'],
  ['POC-6', 'keep', 'Compliance packaging is reusable for customer delivery.'],
] as const

export default function V8Sprint0Page() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="POC Sprint 0"
        title="Sprint 0 结果已经"
        titleAccent="收成 keep / defer"
        summary="Sprint 0 已经把 6 个高风险假设收成可追踪结果：4 个 keep、2 个 defer。现在的重点是把 keep / defer 结论写入结果页，并把 keep 的部分接入 Sprint 1 的 runtime spine。"
        primaryHref="/v8/poc"
        primaryLabel="Back to POC hub"
        secondaryHref="/v8/docs/poc-sprint-0-results"
        secondaryLabel="Open Sprint 0 results"
        metrics={[
          { label: 'Experiments', value: '6', hint: 'decisioned' },
          { label: 'Keep', value: '4', hint: 'core spine' },
          { label: 'Defer', value: '2', hint: 'backlog follow-up' },
        ]}
        sideTitle="Sprint 0 output"
        sideItems={['4 keep / 2 defer', 'release manifest updated', 'ready for Sprint 1']}
        sideStats={[
          { label: 'Status', value: 'closed', hint: 'results recorded' },
          { label: 'Mode', value: 'internal', hint: 'evidence first' },
          { label: 'Next', value: 'Sprint 1', hint: 'runtime spine' },
        ]}
      />

      <V8SectionPanel kicker="Decision" title="Keep / defer ledger" summary="Sprint 0 的结果已经写回 release manifest，并作为 Sprint 1 的输入。">
        <div className="grid gap-3">
          {OUTCOME_ROWS.map(([id, decision, reason]) => (
            <div key={id} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-white">{id}</div>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                  {decision}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-300">{reason}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Experiments"
        title="Six POC hypotheses"
        summary="每个实验的具体输入、输出和去向都已固定。"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {EXPERIMENTS.map((item, index) => (
            <div key={item.title} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">0{index + 1}</div>
                <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                  result
                </span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Exit" title="Sprint 0 exit rules" summary="没有明确结论，就不能进入 Sprint 1。">
        <div className="grid gap-3">
          {[
            '每个 POC 都有 keep / defer 结论。',
            '4/6 POC 进入 keep，满足 Sprint 1 开始条件。',
            'defer 的项保留在 backlog，但不阻塞 runtime spine。',
            '结果已经写入 release manifest 和 Sprint 0 results。',
          ].map((item) => (
            <div key={item} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
              {item}
            </div>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}

