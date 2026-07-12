import Link from 'next/link'

import { V7_FEATURES, V7_FEATURE_CATALOG } from '@/config/v7-features'

import { V7HeroPanel, V7SectionPanel, V7Shell } from './v7-ui'

const RELEASE_GATES = [
  {
    label: 'V3-V6 audit complete',
    description: '历史产品化债务必须先收敛，再进入 V7 正式 POC 与 GA 推进。',
    status: 'ready',
  },
  {
    label: 'UI / API / Flag / Permission visible',
    description: '所有稳定能力必须具备可发现入口、可控开关和权限边界。',
    status: 'ready',
  },
  {
    label: 'Docs / E2E / Observability present',
    description: '客户能够通过文档、验证和可观测性闭环完成交付。',
    status: 'ready',
  },
  {
    label: 'Customer-ready pack frozen',
    description: '安装、升级、回滚、安全、运维和合作伙伴接入材料必须可交付。',
    status: 'pending',
  },
  {
    label: 'GA rollback and support rehearsed',
    description: '升级、回滚、故障恢复和支持流程需要演练证据。',
    status: 'pending',
  },
] as const

const CUSTOMER_READY_ITEMS = [
  'Desktop / container / Helm / manifests',
  'Release note / release record',
  'Upgrade guide / rollback guide',
  'Ops runbook / monitoring / DR',
  'Security guide / threat model / SBOM',
  'Partner onboarding / certification kit',
] as const

const TIMELINE = [
  { phase: 'Pre-RFC', note: 'Threat model, non-goals, open-source reuse, and POC boundaries.' },
  { phase: 'POC', note: 'Runnable demos, automated checks, and go/no-go evidence.' },
  { phase: 'alpha.1', note: 'Protocol Hub and Agent Cards with conformance and UI visibility.' },
  { phase: 'alpha.2', note: 'Trust Domains, workload identity, and trust contracts.' },
  { phase: 'beta.1', note: 'Federated mesh, multi-cluster, event fabric, and sovereign data.' },
  { phase: 'beta.2', note: 'Trusted marketplace, settlement, auto routing, and partner portal.' },
  { phase: 'rc.1', note: 'Freeze stable surfaces, harden recovery paths, and lock artifacts.' },
  { phase: 'v7.0.0 GA', note: 'Signed customer package, support process, and maintenance line.' },
] as const

function gateClass(status: 'ready' | 'pending') {
  return status === 'ready'
    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
    : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
}

function featureClass(enabled: boolean, state: 'planned' | 'active') {
  if (!enabled) {
    return 'border-white/10 bg-white/5 text-slate-300'
  }

  return state === 'active'
    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
    : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
}

export default function V7Page() {
  const enabledCount = V7_FEATURE_CATALOG.filter((feature) => V7_FEATURES[feature.name]).length
  const activeCount = V7_FEATURE_CATALOG.filter((feature) => feature.state === 'active').length
  const plannedCount = V7_FEATURE_CATALOG.length - activeCount
  const releaseReadyCount = RELEASE_GATES.filter((gate) => gate.status === 'ready').length

  return (
    <V7Shell>
      <V7HeroPanel
        kicker="V7.0 GA Control Center"
        title="把 federation 计划变成一张可以直接交付的"
        titleAccent="runtime 指挥台"
        summary="这个页面不再是普通的入口列表，而是 V7 发布边界的视觉总控台。能力状态、开关、文档、验收与 GA 门禁都被压进同一个叙事里，让用户一眼看见还能不能发、差什么、去哪里看。"
        primaryHref="/v7/capabilities"
        primaryLabel="Open capability grid"
        secondaryHref="/v7/docs"
        secondaryLabel="Open docs hub"
        metrics={[
          { label: 'Enabled flags', value: String(enabledCount), hint: 'environment opt-in' },
          { label: 'Live surfaces', value: String(activeCount), hint: 'runtime-backed' },
          { label: 'Open gaps', value: String(plannedCount), hint: 'still planned' },
        ]}
        sideTitle="Release signals"
        sideItems={['UI / API / Flag / Permission are all visible.', 'Docs / E2E / Observability have direct navigation.', 'GA closeout work is tracked in the docs hub.']}
        sideCountLabel="signals"
        sideStats={[
          { label: 'Ready', value: `${releaseReadyCount}/5`, hint: 'gates satisfied' },
          { label: 'Mode', value: 'default-off', hint: 'opt-in by env' },
          { label: 'State', value: 'GA-bound', hint: 'customer delivery' },
        ]}
      />

      <V7SectionPanel
        kicker="Gate ledger"
        title="Release gates"
        summary="这些门禁把 V7 的发布边界压成了可读状态，不再需要翻 spec 才知道卡在哪。"
      >
        <div className="grid gap-3">
          {RELEASE_GATES.map((gate, index) => (
            <div
              key={gate.label}
              className={`group rounded-2xl border px-4 py-3 transition hover:-translate-y-0.5 hover:bg-white/8 ${gateClass(
                gate.status,
              )}`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-current/25 bg-black/15 text-xs font-semibold">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="font-medium">{gate.label}</div>
                </div>
                <span className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                  {gate.status}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-current/90 opacity-90">{gate.description}</p>
            </div>
          ))}
        </div>
      </V7SectionPanel>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.028))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Customer pack</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">交付最小包</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                这些材料决定了 V7 能否从“可用”进入“可交付”。
              </p>
            </div>
            <Link href="/v7/docs" className="text-sm font-medium text-amber-200 underline-offset-4 hover:underline">
              Docs hub
            </Link>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {CUSTOMER_READY_ITEMS.map((item, index) => (
              <div key={item} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-300/10 text-sm font-semibold text-amber-100">
                    {String(index + 1)}
                  </span>
                  <div>
                    <div className="text-sm font-medium text-white">{item}</div>
                    <div className="mt-1 text-xs leading-5 text-slate-400">交付材料 / 验收证据 / 客户可读</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <V7SectionPanel
          kicker="Capability atlas"
          title="能力矩阵"
          summary="每个 capability 都能看见阶段、环境开关与状态。runtime-backed surface 以更深的卡片视觉突出。"
          className="mt-0"
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {V7_FEATURE_CATALOG.map((feature, index) => {
              const enabled = V7_FEATURES[feature.name]
              const isRuntimeBacked = enabled || ['protocol-hub', 'agent-cards', 'trust-domains', 'trust-contract', 'federated-mesh', 'multi-cluster', 'global-event-fabric', 'sovereign-data', 'trusted-marketplace', 'settlement', 'auto-router', 'protocol-lab'].includes(feature.slug)

              return (
                <Link
                  key={feature.name}
                  href={feature.href}
                  className={`group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border p-5 shadow-[0_14px_40px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,0,0,.3)] ${
                    isRuntimeBacked
                      ? 'border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.035))]'
                      : 'border-white/8 bg-white/5'
                  }`}
                >
                  <div className="absolute right-0 top-0 h-20 w-20 -translate-y-6 translate-x-6 rounded-full bg-[radial-gradient(circle,rgba(216,168,77,.18),transparent_70%)] opacity-0 transition group-hover:opacity-100" />
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{feature.stage}</div>
                      <h3 className="mt-1 text-lg font-semibold text-white">{feature.label}</h3>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] ${featureClass(
                        enabled,
                        feature.state,
                      )}`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-300">{feature.description}</p>

                  <div className="mt-4 grid gap-2 text-xs text-slate-400">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2">
                      <span>Env</span>
                      <span className="font-mono text-slate-200">{feature.env}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2">
                      <span>Status</span>
                      <span className="font-medium text-slate-100">{feature.state}</span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between">
                    <div className="text-sm font-medium text-amber-200">Open capability</div>
                    <div className="text-xs text-slate-500">#{String(index + 1).padStart(2, '0')}</div>
                  </div>
                </Link>
              )
            })}
          </div>
        </V7SectionPanel>
      </div>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Roadmap</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Timeline</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                把 Pre-RFC / POC / Alpha / Beta / RC / GA 展成一条可以直接扫读的执行轨迹。
              </p>
            </div>
            <Link href="/v7/docs/release-note" className="text-sm font-medium text-amber-200 underline-offset-4 hover:underline">
              Release note
            </Link>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {TIMELINE.map((item, index) => (
              <div key={item.phase} className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-amber-300/80 via-slate-500/50 to-emerald-300/70" />
                <div className="pl-3">
                  <div className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
                    {String(index + 1).padStart(2, '0')} / {item.phase}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-100">{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.95),rgba(9,17,30,.82))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.2)]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Docs hub</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">文档与入口</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                release note、release record、customer-ready pack、ops、upgrade、security、onboarding。
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3">
            <Link href="/v7/flags" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Registry</div>
              <div className="mt-1 text-base font-medium text-white">Flags registry</div>
            </Link>
            <Link href="/v7/docs/release-manifest" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Manifest</div>
              <div className="mt-1 text-base font-medium text-white">Release manifest</div>
            </Link>
            <Link href="/v7/docs/customer-ready-artifact-chain" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Artifacts</div>
              <div className="mt-1 text-base font-medium text-white">Customer-ready chain</div>
            </Link>
            <Link href="/v7/docs/partner-onboarding-evidence" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Partners</div>
              <div className="mt-1 text-base font-medium text-white">Partner evidence</div>
            </Link>
            <Link href="/v7/docs/federation-runtime-hardening" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Hardening</div>
              <div className="mt-1 text-base font-medium text-white">Federation hardening</div>
            </Link>
            <Link href="/v7/docs/ga-closeout-plan" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Closeout</div>
              <div className="mt-1 text-base font-medium text-white">GA closeout plan</div>
            </Link>
            <Link href="/v7/docs" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:bg-white/10">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Hub</div>
              <div className="mt-1 text-base font-medium text-white">Open docs hub</div>
            </Link>
          </div>

          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Open items</div>
            <div className="mt-3 grid gap-2 text-sm text-slate-200">
              <div className="rounded-xl border border-white/8 bg-white/5 px-3 py-2">Customer package sealing</div>
              <div className="rounded-xl border border-white/8 bg-white/5 px-3 py-2">Partner onboarding evidence</div>
              <div className="rounded-xl border border-white/8 bg-white/5 px-3 py-2">Upgrade / rollback rehearsal</div>
              <div className="rounded-xl border border-white/8 bg-white/5 px-3 py-2">Federation runtime hardening</div>
            </div>
          </div>
        </section>
      </div>
    </V7Shell>
  )
}
