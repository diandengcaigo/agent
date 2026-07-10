import Link from 'next/link'

import { V7_FEATURES, V7_FEATURE_CATALOG } from '@/config/v7-features'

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

function statusClass(status: 'ready' | 'pending') {
  return status === 'ready'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
}

function featureClass(enabled: boolean, state: 'planned' | 'active') {
  if (!enabled) {
    return 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400'
  }

  return state === 'active'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
}

export default function V7Page() {
  const enabledCount = V7_FEATURE_CATALOG.filter((feature) => V7_FEATURES[feature.name]).length

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 p-6">
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-8 text-white shadow-2xl shadow-slate-950/30 dark:border-slate-800">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-slate-200">
              V7.0 GA Control Center
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              从 V3-V6 产品化补齐，推进到 V7 客户交付
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              这里把全量发布计划拆成可见入口、可控开关、可验收文档和可执行路线。
              没有 UI、API、权限、E2E 和文档的能力，不算真正释放。
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-[24rem]">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Flags</div>
              <div className="mt-2 text-3xl font-semibold">{enabledCount}/12</div>
              <div className="mt-1 text-sm text-slate-300">当前环境显式开启的 V7 能力</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">State</div>
              <div className="mt-2 text-3xl font-semibold">GA-bound</div>
              <div className="mt-1 text-sm text-slate-300">默认关闭，按环境显式释放</div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Release gates</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                这些门禁对应 V7 计划里的客交付与 GA 门槛。
              </p>
            </div>
            <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
              V7 target
            </span>
          </div>

          <div className="mt-5 grid gap-3">
            {RELEASE_GATES.map((gate) => (
              <div key={gate.label} className={`rounded-xl border px-4 py-3 ${statusClass(gate.status)}`}>
                <div className="flex items-center justify-between gap-4">
                  <div className="font-medium">{gate.label}</div>
                  <span className="text-xs font-semibold uppercase tracking-[0.18em]">
                    {gate.status}
                  </span>
                </div>
                <p className="mt-1 text-sm opacity-90">{gate.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Customer-ready pack</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                这些材料是 V7 客户交付的最小包。
              </p>
            </div>
            <Link href="/v7/docs" className="text-sm font-medium text-primary hover:underline">
              Open docs hub
            </Link>
          </div>

          <div className="mt-5 grid gap-3">
            {CUSTOMER_READY_ITEMS.map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  GA
                </span>
                <span className="text-sm font-medium">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Capability matrix</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              每个能力都能看到阶段、环境开关和当前状态。
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Current mode:</span> default-off, opt-in by env
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {V7_FEATURE_CATALOG.map((feature) => {
            const enabled = V7_FEATURES[feature.name]

            return (
              <Link
                key={feature.name}
                href={feature.href}
                className="flex h-full flex-col rounded-2xl border bg-background p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      {feature.stage}
                    </div>
                    <h3 className="mt-1 text-lg font-semibold">{feature.label}</h3>
                  </div>
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${featureClass(enabled, feature.state)}`}>
                    {enabled ? 'ON' : 'OFF'}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-6 text-muted-foreground">{feature.description}</p>

                <div className="mt-4 grid gap-2 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2">
                    <span>Env</span>
                    <span className="font-mono">{feature.env}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-2">
                    <span>Status</span>
                    <span className="font-medium">{feature.state}</span>
                  </div>
                </div>

                <div className="mt-5 text-sm font-medium text-primary hover:underline">
                  Open capability
                </div>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Timeline</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              把计划里的 Pre-RFC / POC / Alpha / Beta / RC / GA 展成执行顺序。
            </p>
          </div>
          <Link href="/v7/docs/release-note" className="text-sm font-medium text-primary hover:underline">
            View release note
          </Link>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {TIMELINE.map((item) => (
            <div key={item.phase} className="rounded-xl border border-border/70 bg-muted/30 p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{item.phase}</div>
              <p className="mt-2 text-sm leading-6 text-foreground">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Docs hub</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              release note、release record、customer-ready pack、ops、upgrade、security、onboarding。
            </p>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium">
            <Link href="/v7/flags" className="text-primary hover:underline">
              Flags registry
            </Link>
            <Link href="/v7/docs/release-manifest" className="text-primary hover:underline">
              Release manifest
            </Link>
            <Link href="/v7/docs" className="text-primary hover:underline">
              Open docs hub
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
