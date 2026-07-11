import Link from 'next/link'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'

const POCS = [
  { id: 'POC-1', title: 'Agent workforce catalog', route: '/v8/poc/sprint-0', note: 'Agent 目录、所有权、技能和信任模型。' },
  { id: 'POC-2', title: 'Goal-to-portfolio orchestration', route: '/v8/poc/sprint-0', note: 'Goal → Program → Project → Task Graph。' },
  { id: 'POC-3', title: 'Controlled self-improvement', route: '/v8/poc/sprint-0', note: 'Trace/Eval → Proposal → Approval → Canary。' },
  { id: 'POC-4', title: 'Organizational memory', route: '/v8/poc/sprint-1', note: '版本、血缘、保留与删除。' },
  { id: 'POC-5', title: 'Enterprise digital twin', route: '/v8/poc/sprint-1', note: '模拟、容量、失败场景和恢复预演。' },
  { id: 'POC-6', title: 'Continuous compliance', route: '/v8/poc/sprint-1', note: '策略、审计、供应链和证据包。' },
] as const

export default function V8PocPage() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="V8 POC hub"
        title="先把 POC 做成"
        titleAccent="两段式验证流程"
        summary="Sprint 0 用来验证高风险假设，Sprint 1 用来把通过的能力接到统一 runtime spine。先有 keep / kill，再有架构冻结，最后才谈 alpha。"
        primaryHref="/v8/poc/sprint-0"
        primaryLabel="Open Sprint 0"
        secondaryHref="/v8/poc/sprint-1"
        secondaryLabel="Open Sprint 1"
        metrics={[
          { label: 'POCs', value: '6', hint: 'keep / kill' },
          { label: 'Sprints', value: '2', hint: '0 + 1' },
          { label: 'Gate', value: 'evidence', hint: 'before alpha' },
        ]}
        sideTitle="Shortcuts"
        sideItems={['Evidence gate', 'POC backlog', 'Release manifest']}
        sideStats={[
          { label: 'Mode', value: 'Discovery', hint: 'default-off' },
          { label: 'Output', value: 'Decision', hint: 'keep or kill' },
          { label: 'Next', value: 'alpha', hint: 'after freeze' },
        ]}
      />

      <V8SectionPanel kicker="Backlog" title="POC candidates" summary="每个 POC 都要先产生可验证结论，而不是无限扩展。">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {POCS.map((p, index) => (
            <Link
              key={p.id}
              href={p.route}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{p.id}</div>
                  <h3 className="mt-1 text-lg font-semibold text-white">{p.title}</h3>
                </div>
                <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                  #{String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{p.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}
