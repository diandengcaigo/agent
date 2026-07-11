import Link from 'next/link'

import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'

import styles from '../v7-decor.module.css'

export default function V7CapabilitiesPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06101c] text-slate-50">
      <div aria-hidden="true" className={`${styles.decorLayer} pointer-events-none absolute inset-0`} />

      <div className="relative mx-auto max-w-7xl px-5 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(9,17,30,.96),rgba(5,10,18,.96))] shadow-[0_30px_120px_rgba(0,0,0,.35)]">
          <div className="relative grid gap-8 px-6 py-7 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-amber-200">
                Capability atlas
              </div>
              <h1 className="mt-5 max-w-2xl font-serif text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
                V7 的能力面板，继续保持
                <span className="text-amber-200"> runtime 真实感</span>
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                这里不只是一个能力目录，而是把阶段、开关、状态和交付入口压成可扫读的控制面。
                每张卡都保留 runtime 或交付解释，方便直接跳转到具体实现页。
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/v7"
                  className="inline-flex items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/12 px-4 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-300/18"
                >
                  Back to control center
                </Link>
                <Link
                  href="/v7/docs/release-manifest"
                  className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                >
                  Open release manifest
                </Link>
              </div>
            </div>

            <div className="grid gap-4">
              <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">Routing</span>
                  <span className="rounded-full border border-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200">
                    {V7_FEATURE_CATALOG.length} capabilities
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">ON</div>
                    <div className="mt-2 text-3xl font-semibold text-white">
                      {V7_FEATURE_CATALOG.filter((feature) => V7_FEATURES[feature.name]).length}
                    </div>
                    <div className="mt-1 text-xs text-slate-300">flag enabled</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Runtime</div>
                    <div className="mt-2 text-3xl font-semibold text-white">8</div>
                    <div className="mt-1 text-xs text-slate-300">live backed</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Docs</div>
                    <div className="mt-2 text-3xl font-semibold text-white">9</div>
                    <div className="mt-1 text-xs text-slate-300">delivery pages</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.5rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.03))] p-4">
                <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Entry points</div>
                <div className="mt-4 grid gap-2">
                  <Link
                    href="/v7/flags"
                    className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                  >
                    Flag registry
                  </Link>
                  <Link
                    href="/v7/docs"
                    className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                  >
                    Docs hub
                  </Link>
                  <Link
                    href="/v7/docs/release-manifest"
                    className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                  >
                    Release manifest
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-8 rounded-[1.75rem] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.025))] p-5 shadow-[0_20px_60px_rgba(0,0,0,.18)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Capability atlas</div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">能力矩阵</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                保留每个 capability 的阶段、开关和状态，同时把 runtime-backed surface 用更深的卡片强调出来。
              </p>
            </div>
            <div className="text-sm text-slate-300">
              <span className="font-medium text-white">Current mode:</span> default-off, opt-in by env
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {V7_FEATURE_CATALOG.map((feature) => {
          const enabled = V7_FEATURES[feature.name]
          const runtimeBacked = [
            'protocol-hub',
            'agent-cards',
            'trust-domains',
            'trust-contract',
            'federated-mesh',
            'multi-cluster',
            'global-event-fabric',
            'sovereign-data',
            'trusted-marketplace',
            'settlement',
            'auto-router',
            'protocol-lab',
          ].includes(feature.slug)

          return (
            <Link
              key={feature.name}
              href={feature.href}
              className={`group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] border p-5 shadow-[0_14px_40px_rgba(0,0,0,.18)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_60px_rgba(0,0,0,.3)] ${
                runtimeBacked
                  ? 'border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.035))]'
                  : 'border-white/8 bg-white/5'
              }`}
            >
              <div className="absolute right-0 top-0 h-20 w-20 -translate-y-6 translate-x-6 rounded-full bg-[radial-gradient(circle,rgba(216,168,77,.18),transparent_70%)] opacity-0 transition group-hover:opacity-100" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">
                    {feature.stage}
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-white">{feature.label}</h2>
                </div>
                <span className="rounded-full border border-white/10 bg-black/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-100">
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
                <div className="text-xs text-slate-500">{runtimeBacked ? 'runtime-backed' : 'planned'}</div>
              </div>
            </Link>
          )
        })}
      </div>
        </section>
      </div>
    </div>
  )
}
