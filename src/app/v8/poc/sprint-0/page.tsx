import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8-ui'

const EXPERIMENTS = [
  {
    title: 'Workforce catalog',
    note: '验证 Agent 目录、所有权、skills、履历、信任和成本元数据是否能统一浏览。',
  },
  {
    title: 'Goal-to-portfolio',
    note: '验证 Goal → Program → Project → Task Graph 是否能保留层级、依赖和审批。',
  },
  {
    title: 'Self-improvement',
    note: '验证 Trace / Eval → Proposal → Approval → Sandbox → Canary 的最小闭环。',
  },
  {
    title: 'Memory',
    note: '验证记忆版本、血缘、保留和删除是否能被记录和回放。',
  },
  {
    title: 'Digital twin',
    note: '验证容量和故障模拟是否能给出可解释的预测结果。',
  },
  {
    title: 'Compliance',
    note: '验证策略、审计和供应链证据是否能自动拼成可交付包。',
  },
] as const

export default function V8Sprint0Page() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="POC Sprint 0"
        title="先做高风险假设"
        titleAccent="的 keep / kill"
        summary="Sprint 0 不追求大而全，只验证最危险、最容易翻车的 6 个假设。通过后才允许进入 Sprint 1。"
        primaryHref="/v8/poc"
        primaryLabel="Back to POC hub"
        secondaryHref="/v8/docs/evidence-gate"
        secondaryLabel="Open evidence gate"
        metrics={[
          { label: 'Experiments', value: '6', hint: 'high risk' },
          { label: 'Output', value: 'decisions', hint: 'keep / kill' },
          { label: 'Gate', value: 'freeze', hint: 'before sprint 1' },
        ]}
        sideTitle="Sprint 0 checks"
        sideItems={['可运行 demo', '自动化验证', '结论明确']}
        sideStats={[
          { label: 'Status', value: 'planned', hint: 'not yet shipped' },
          { label: 'Mode', value: 'internal', hint: 'no customer GA' },
          { label: 'Next', value: 'Sprint 1', hint: 'only after evidence' },
        ]}
      />

      <V8SectionPanel
        kicker="Experiments"
        title="Six POC hypotheses"
        summary="每个实验都应该有明确的输入、输出、验证方式和淘汰条件。"
      >
        <div className="grid gap-4 md:grid-cols-2">
          {EXPERIMENTS.map((item, index) => (
            <div key={item.title} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">0{index + 1}</div>
                <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                  validate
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
            '每个 POC 都要有 pass / fail / defer 结论。',
            '至少 4/6 POC 通过，剩余 POC 也必须有明确处置。',
            '不通过的 POC 必须给出 kill / defer 原因。',
            'Sprint 0 结果要写入 release manifest 和 release record。',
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
