import Link from 'next/link'

import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'

function flagValue(value: boolean) {
  return value ? 'true' : 'false'
}

export default function V7FlagsPage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">V7 Flag Registry</h1>
        <p className="mt-2 text-muted-foreground">
          当前环境下所有 V7 开关的默认态与控制目标。
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-medium">
          <Link href="/v7" className="text-primary hover:underline">
            Control center
          </Link>
          <Link href="/v7/docs/release-manifest" className="text-primary hover:underline">
            Release manifest
          </Link>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border bg-card shadow-sm">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-[0.18em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Capability</th>
              <th className="px-4 py-3">Flag</th>
              <th className="px-4 py-3">Current</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Route</th>
            </tr>
          </thead>
          <tbody>
            {V7_FEATURE_CATALOG.map((feature) => {
              const current = V7_FEATURES[feature.name]

              return (
                <tr key={feature.name} className="border-t">
                  <td className="px-4 py-3 font-medium">{feature.label}</td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {feature.env}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border px-2.5 py-1 text-xs font-semibold">
                      {flagValue(current)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{feature.stage}</td>
                  <td className="px-4 py-3 text-muted-foreground">{feature.href}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
