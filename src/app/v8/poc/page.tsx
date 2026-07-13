import Link from 'next/link'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'

const POCS = [
  { id: 'POC-1', title: 'Agent workforce catalog', route: '/v8/poc/sprint-0', note: 'Keep. Agent 目录、所有权、技能和信任模型。' },
  { id: 'POC-2', title: 'Goal-to-portfolio orchestration', route: '/v8/portfolio', note: 'Keep. Goal → Program → Project → Task Graph。' },
  { id: 'POC-3', title: 'Controlled self-improvement', route: '/v8/poc/sprint-0', note: 'Defer. Trace/Eval → Proposal → Approval → Canary。' },
  { id: 'POC-4', title: 'Organizational memory', route: '/v8/poc/sprint-1', note: 'Keep. 版本、血缘、保留与删除。' },
  { id: 'POC-5', title: 'Enterprise digital twin', route: '/v8/poc/sprint-1', note: 'Defer. 模拟、容量、失败场景和恢复预演。' },
  { id: 'POC-6', title: 'Continuous compliance', route: '/v8/compliance', note: 'Keep. 策略、审计、供应链、证据包和 replay。' },
] as const

const OUTCOME_SUMMARY = [
  { label: 'Keep', value: '4', hint: 'core V8 spine' },
  { label: 'Defer', value: '2', hint: 'backlog follow-up' },
  { label: 'Kill', value: '0', hint: 'no hard stop' },
] as const

export default function V8PocPage() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="V8 POC hub"
        title="V8 POC 已经收口成"
        titleAccent="keep / defer + runtime spine"
        summary="Sprint 0 的高风险假设已经给出 keep / defer 结果，Sprint 1 把通过项接成统一 runtime spine。现在的 POC 页面是结果总览，不再是纯计划页。"
        primaryHref="/v8/poc/sprint-0"
        primaryLabel="Open Sprint 0 results"
        secondaryHref="/v8/poc/sprint-1"
        secondaryLabel="Open Sprint 1 results"
        metrics={[
          { label: 'POCs', value: '6', hint: 'decisioned' },
          { label: 'Sprints', value: '2', hint: 'resulted' },
          { label: 'Gate', value: 'freeze', hint: 'before alpha' },
        ]}
        sideTitle="Outcomes"
        sideItems={['Sprint 0: 4 keep / 2 defer', 'Sprint 1: runtime spine frozen', 'Hardening: evidence-linked']}
        sideStats={[
          { label: 'Mode', value: 'Execution', hint: 'evidence first' },
          { label: 'Output', value: 'Ledger', hint: 'keep / defer recorded' },
          { label: 'Next', value: 'alpha', hint: 'after freeze' },
        ]}
      />

      <V8SectionPanel kicker="Ledger" title="POC results" summary="每个 POC 都已经形成可追踪结论，并回写到 manifest / release docs。">
        <div className="grid gap-4 md:grid-cols-3">
          {OUTCOME_SUMMARY.map((item) => (
            <div key={item.label} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.label}</div>
              <div className="mt-2 text-3xl font-semibold text-white">{item.value}</div>
              <p className="mt-2 text-sm leading-6 text-slate-300">{item.hint}</p>
            </div>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Backlog" title="POC candidate ledger" summary="保留的项接入 runtime spine，延后的项继续留在 backlog，但不阻塞 Sprint 1。">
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
