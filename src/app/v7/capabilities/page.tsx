import Link from 'next/link'

import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'

export default function V7CapabilitiesPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">V7 Capabilities</h1>
        <p className="mt-2 text-muted-foreground">
          V7 的能力入口清单。每个能力都带着阶段、环境开关和客户交付说明。
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium">
          <Link href="/v7/flags" className="text-primary hover:underline">
            Flag registry
          </Link>
          <Link href="/v7/docs/release-manifest" className="text-primary hover:underline">
            Release manifest
          </Link>
        </div>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {V7_FEATURE_CATALOG.map((feature) => {
          const enabled = V7_FEATURES[feature.name]

          return (
            <Link
              key={feature.name}
              href={feature.href}
              className="rounded-xl border bg-card p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    {feature.stage}
                  </div>
                  <h2 className="mt-1 text-lg font-semibold">{feature.label}</h2>
                </div>
                <span className="rounded-full border px-2.5 py-1 text-xs font-semibold">
                  {enabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">{feature.description}</p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
