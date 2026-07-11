import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8-ui'

const SPINE = [
  { title: 'Identity and permissions', note: 'keep - 把统一身份、权限和审计变成 V8 的基础 spine。' },
  { title: 'Event and trace', note: 'keep - 把事件、Trace、Cost 与运行证据串起来。' },
  { title: 'Memory and lineage', note: 'keep - 把记忆版本、血缘与可删除性固定下来。' },
  { title: 'Compliance packaging', note: 'keep - 把策略、审计、供应链和客户证据拼成包。' },
  { title: 'Migration shape', note: 'keep - 把 V7→V8 的兼容与回滚路线明确下来。' },
] as const

const SPINE_CHECKS = [
  'OpenFGA / OPA 负责身份与策略边界。',
  'Temporal / BullMQ / NATS 负责事件、工作流和恢复。',
  '记忆与血缘以文档和 release manifest 作为可追踪输入。',
  '客户交付包、升级与回滚路径都已纳入同一条 spine。',
] as const

export default function V8Sprint1Page() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="POC Sprint 1"
        title="Sprint 1 已经把 keep 项"
        titleAccent="接成 runtime spine"
        summary="Sprint 1 的任务已经完成：把 Sprint 0 的 keep 项接到统一 runtime spine，并冻结迁移形状。这里是 runtime spine 的结果页，不是纯计划页。"
        primaryHref="/v8/poc"
        primaryLabel="Back to POC hub"
        secondaryHref="/v8/docs/poc-sprint-1-results"
        secondaryLabel="Open Sprint 1 results"
        metrics={[
          { label: 'Spine', value: '5', hint: 'layers frozen' },
          { label: 'Freeze', value: 'yes', hint: 'architecture ready' },
          { label: 'GA', value: 'later', hint: 'after alpha' },
        ]}
        sideTitle="Sprint 1 output"
        sideItems={['runtime spine frozen', 'migration shape documented', 'alpha gate ready']}
        sideStats={[
          { label: 'Mode', value: 'freeze', hint: 'after evidence' },
          { label: 'Output', value: 'spine', hint: 'shared runtime path' },
          { label: 'Next', value: 'alpha.1', hint: 'after manifest sync' },
        ]}
      />

      <V8SectionPanel
        kicker="Integration"
        title="Runtime spine"
        summary="Sprint 1 不再追求新概念，而是把通过的 POC 接入统一治理、审计和迁移路径。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SPINE.map((item) => (
            <div key={item.title} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
              <h3 className="text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.note}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Checks" title="Freeze checks" summary="runtime spine 的冻结点已经固定成可检查条目。">
        <div className="grid gap-3">
          {SPINE_CHECKS.map((item) => (
            <div key={item} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-slate-200">
              {item}
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Exit" title="Sprint 1 exit rules" summary="通过整合后，才允许进入 alpha.1。">
        <div className="grid gap-3">
          {[
            '统一身份、权限、事件、Trace、Cost 与审计 spine 已接通。',
            'V7→V8 的迁移和回滚路径可以演示。',
            '每个通过的 POC 都有 keep / defer 结论。',
            '架构已经冻结，可以进入 alpha.1。',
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
