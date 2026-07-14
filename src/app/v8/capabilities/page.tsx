import Link from 'next/link'

import { V8Shell, V8SectionPanel, V8HeroPanel } from '../v8-ui'

const WORK_PACKAGES = [
  { id: 'WP0', title: 'Product vision and RFC', stage: 'Discovery', route: '/v8/docs/product-vision-draft', state: 'set the boundary' },
  { id: 'WP1', title: 'AI workforce catalog', stage: 'POC', route: '/v8/docs/poc-sprint-0-results', state: 'keep' },
  { id: 'WP2', title: 'Goal-to-portfolio orchestration', stage: 'POC', route: '/v8/portfolio', state: 'live POC' },
  { id: 'WP3', title: 'Controlled self-improvement', stage: 'Runtime', route: '/v8/improvements', state: 'landed' },
  { id: 'WP4', title: 'Organizational memory', stage: 'POC', route: '/v8/memory', state: 'controlled preview' },
  { id: 'WP5', title: 'Enterprise digital twin', stage: 'POC', route: '/v8/simulation', state: 'first POC' },
  { id: 'WP6', title: 'Continuous compliance', stage: 'POC', route: '/v8/compliance', state: 'first POC' },
  { id: 'WP7', title: 'Human-agent workspace', stage: 'Runtime', route: '/v8/workspace', state: 'landed' },
  { id: 'WP8', title: 'Skill evolution', stage: 'POC', route: '/v8/skills', state: 'controlled preview' },
  { id: 'WP9', title: 'Industry packs', stage: 'POC', route: '/v8/industry-packs', state: 'controlled preview' },
  { id: 'WP10', title: 'Commercialization', stage: 'Runtime', route: '/v8/commercialization', state: 'controlled preview' },
  { id: 'WP11', title: 'Federation and partner onboarding', stage: 'POC', route: '/v8/federation', state: 'controlled preview' },
] as const

const CONTROL_LANES = [
  { label: 'Now', value: 'Signed reference', note: 'post-GA only: reference and maintenance.', href: '/v8/docs/release-record' },
  { label: 'Sprint 0', value: 'Keep / defer', note: 'result ledger and closeout.', href: '/v8/docs/poc-sprint-0-results' },
  { label: 'Sprint 1', value: 'Runtime spine', note: 'freeze result and shared path.', href: '/v8/docs/poc-sprint-1-results' },
  { label: 'Gate', value: 'GA tag', note: 'v8.0.0 immutable release anchor.', href: '/v8/docs/ga-tag' },
] as const

const GA_LANES = [
  { label: 'Release record', value: 'signed', note: '写清楚阶段记录、open items 和签字位。', href: '/v8/docs/release-record' },
  { label: 'Customer pack', value: 'sealed bundle', note: '把客户交付材料、支持包和签名档案封装成包。', href: '/v8/docs/customer-ready-pack' },
  { label: 'Partner evidence', value: 'sealed', note: '把合作伙伴接入、结算和认证证据补齐。', href: '/v8/docs/partner-onboarding-evidence' },
  { label: 'Hardening', value: 'evidence-linked', note: '把联邦运行时加固和回退演练补齐。', href: '/v8/docs/federation-runtime-hardening' },
  { label: 'Signed archive', value: 'published', note: '把最终封装包、校验和 provenance 固化。', href: '/v8/docs/signed-package-archive' },
  { label: 'GA tag', value: 'v8.0.0', note: '把最终发布锚点固定成不可变标签。', href: '/v8/docs/ga-tag' },
] as const

export default function V8CapabilitiesPage() {
  return (
    <V8Shell>
      <V8HeroPanel
        kicker="V8 work packages"
        title="把 V8 拆成"
        titleAccent="可逐个推进的工作包"
        summary="这个页面保留 V8 的工作包 atlas 和 signed GA 参考。WP2 / WP3 / WP4 / WP5 / WP6 / WP7 / WP8 / WP9 / WP10 / WP11 现在都有真实页面和 live 数据，不再是纯计划态。"
        primaryHref="/v8"
        primaryLabel="Back to control center"
        secondaryHref="/v8/docs/release-manifest"
        secondaryLabel="Open release manifest"
        metrics={[
          { label: 'Work packages', value: String(WORK_PACKAGES.length), hint: 'discovery to archive' },
          { label: 'Runtime', value: String(WORK_PACKAGES.length - 2), hint: 'live surfaces' },
          { label: 'GA gates', value: 'sealed', hint: 'sign-off complete' },
        ]}
        sideTitle="Routing"
        sideItems={['Discovery first', 'POC results', 'GA closeout']}
        sideStats={[
          { label: 'Mode', value: 'reference', hint: 'post-GA + live surface' },
          { label: 'Track', value: 'V8.0.0', hint: 'signed release' },
          { label: 'State', value: 'sealed', hint: 'archive only' },
        ]}
      />

      <V8SectionPanel kicker="Control" title="Execution lanes" summary="把 Sprint、门禁、收口和 live 功能面放在同一排，方便回看和维护。">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {CONTROL_LANES.map((lane) => (
            <Link
              key={lane.label}
              href={lane.href}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{lane.label}</div>
              <div className="mt-2 text-lg font-semibold text-white">{lane.value}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{lane.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="GA" title="Closeout lanes" summary="GA 的最后四个检查面已经完成，这里保留为归档入口。">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {GA_LANES.map((lane) => (
            <Link
              key={lane.label}
              href={lane.href}
              className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5 transition hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8"
            >
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{lane.label}</div>
              <div className="mt-2 text-lg font-semibold text-white">{lane.value}</div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{lane.note}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>

      <V8SectionPanel kicker="Atlas" title="Work package grid" summary="每个工作包都要先被写进文档、门禁和证据链，再进入开发。">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {WORK_PACKAGES.map((pkg, index) => (
            <Link
              key={pkg.id}
              href={pkg.route}
              className="group rounded-[1.5rem] border border-white/10 bg-white/5 p-5 shadow-[0_14px_40px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-1 hover:border-sky-300/25 hover:bg-white/8 hover:shadow-[0_24px_60px_rgba(0,0,0,.3)]"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{pkg.stage}</div>
                  <h3 className="mt-1 text-lg font-semibold text-white">{pkg.title}</h3>
                </div>
                <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
                  #{String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{pkg.id}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.2em] text-sky-200">{pkg.state}</p>
            </Link>
          ))}
        </div>
      </V8SectionPanel>
    </V8Shell>
  )
}
