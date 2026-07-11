import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8-ui'

const SPINE = [
  { title: 'Identity and permissions', note: '把统一身份、权限和审计变成 V8 的基础 spine。' },
  { title: 'Event and trace', note: '把事件、Trace、Cost 与运行证据串起来。' },
  { title: 'Memory and lineage', note: '把记忆版本、血缘与可删除性固定下来。' },
  { title: 'Compliance packaging', note: '把策略、审计、供应链和客户证据拼成包。' },
  { title: 'Migration shape', note: '把 V7→V8 的兼容与回滚路线明确下来。' },
] as const

export default function V8Sprint1Page() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="POC Sprint 1"
        title="把通过的 POC 接成"
        titleAccent="统一 runtime spine"
        summary="Sprint 1 的任务是把 Sprint 0 里通过的能力接成可以继续发展的基础，不再只是孤立 demo。"
        primaryHref="/v8/poc"
        primaryLabel="Back to POC hub"
        secondaryHref="/v8/docs/release-manifest"
        secondaryLabel="Open release manifest"
        metrics={[
          { label: 'Spine', value: '5', hint: 'integration layers' },
          { label: 'Freeze', value: 'next', hint: 'after evidence' },
          { label: 'GA', value: 'later', hint: 'not in Sprint 1' },
        ]}
        sideTitle="Sprint 1 focus"
        sideItems={['统一身份', '统一事件', '统一证据']}
        sideStats={[
          { label: 'Mode', value: 'integration', hint: 'not product GA' },
          { label: 'Output', value: 'freeze', hint: 'architecture ready' },
          { label: 'Next', value: 'alpha', hint: 'only after freeze' },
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

      <V8SectionPanel kicker="Exit" title="Sprint 1 exit rules" summary="通过整合后，才允许进入 alpha.1。">
        <div className="grid gap-3">
          {[
            '统一身份、权限、事件、Trace、Cost 与审计 spine 已接通。',
            'V7→V8 的迁移和回滚路径写入文档并能演示。',
            '每个通过的 POC 都有明确的保留、延期或淘汰结论。',
            '架构冻结后，才能进入 alpha.1。',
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
