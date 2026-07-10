import Link from 'next/link'

import { V6_FEATURES, V6_FEATURE_CATALOG } from '@/config/v6-features'

const RELEASE_GATES = [
  {
    label: 'Flags visible and controllable',
    description: '每个 V6 能力都必须能通过显式开关控制，默认态不能伪装成 GA 已开启。',
    status: 'ready',
  },
  {
    label: 'Core paths reachable from UI',
    description: '主路径必须能从界面进入，并能映射到可验证的代码或服务实现。',
    status: 'ready',
  },
  {
    label: 'Validation chain green',
    description: 'lint、typecheck、E2E 需要持续通过，避免仅靠文档口径宣布 GA。',
    status: 'ready',
  },
  {
    label: 'Dirty worktree closed',
    description: 'GA 前需要把遗留改动清到可发布状态，再做最终封版。',
    status: 'pending',
  },
  {
    label: 'Customer-ready pack',
    description: '安装、升级、回滚、运维、上线说明必须可交付且可复核。',
    status: 'pending',
  },
] as const

const CUSTOMER_READY_ITEMS = [
  'Installer / container / Helm 包',
  'Release notes',
  'Upgrade guide',
  'Ops runbook',
  'Security guide',
  'Onboarding kit',
] as const

function statusClass(status: 'ready' | 'pending') {
  return status === 'ready'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
}

function featureClass(enabled: boolean, state: 'active' | 'planned') {
  if (!enabled) {
    return 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400'
  }

  return state === 'active'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
    : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
}

export default function V6Page() {
  const enabledCount = V6_FEATURE_CATALOG.filter((feature) => V6_FEATURES[feature.name]).length
  const activeCount = V6_FEATURE_CATALOG.filter((feature) => feature.state === 'active').length

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-8 p-6">
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-8 text-white shadow-2xl shadow-slate-950/30 dark:border-slate-800">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.24em] text-slate-200">
              V6.0 GA Control Center
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
              从计划文本进入可控发布面
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              这里是 V6 的发布入口，不再把未落地能力当成已发布能力。默认关闭、显式开启、路径可见、验证可复核，才算能往 GA 推。
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:w-[24rem]">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Enabled</div>
              <div className="mt-2 text-3xl font-semibold">{enabledCount}/9</div>
              <div className="mt-1 text-sm text-slate-300">当前环境已显式开启的 V6 能力</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="text-xs uppercase tracking-[0.18em] text-slate-400">Active</div>
              <div className="mt-2 text-3xl font-semibold">{activeCount}/9</div>
              <div className="mt-1 text-sm text-slate-300">产品线内定义为可落地的能力数</div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Release gates</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                这些门槛对应 V6.0 GA 的基本落地条件。
              </p>
            </div>
            <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
              GA target
            </span>
          </div>

          <div className="mt-5 grid gap-3">
            {RELEASE_GATES.map((gate) => (
              <div
                key={gate.label}
                className={`rounded-xl border px-4 py-3 ${statusClass(gate.status)}`}
              >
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
          <h2 className="text-2xl font-semibold tracking-tight">Customer-ready pack</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            GA 包里必须能直接交付给客户和运维，不再只停留在内部说明。
          </p>

          <div className="mt-5 grid gap-3">
            {CUSTOMER_READY_ITEMS.map((item) => (
              <div
                key={item}
                className="flex items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                  {item.length > 18 ? 'GA' : 'OK'}
                </span>
                <span className="text-sm font-medium">{item}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Definition: <span className="font-mono">docs/v6/v6-customer-ready-pack.md</span>
          </p>
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Capability matrix</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              显式标出每个能力的环境开关、阶段和当前状态。没有路由的能力不会伪装成已完成。
            </p>
          </div>
          <div className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Current mode:</span> default-off, opt-in by env
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {V6_FEATURE_CATALOG.map((feature) => {
            const enabled = V6_FEATURES[feature.name]
            const href = feature.href

            const card = (
              <div className="flex h-full flex-col rounded-2xl border bg-background p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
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
                    <span className="font-medium">{feature.state === 'active' ? 'active' : 'planned'}</span>
                  </div>
                </div>

                <div className="mt-5">
                  {href ? (
                    <Link
                      href={href}
                      className="inline-flex items-center text-sm font-medium text-primary hover:underline"
                    >
                      Open capability
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">Route not yet exposed in GA surface</span>
                  )}
                </div>
              </div>
            )

            return card
          })}
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Docs hub</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Customer-ready 文档入口和 release 交付材料。
            </p>
          </div>
          <Link href="/v6/docs" className="text-sm font-medium text-primary hover:underline">
            Open docs hub
          </Link>
        </div>
      </section>
    </div>
  )
}
