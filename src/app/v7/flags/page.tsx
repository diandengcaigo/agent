import { V7_FEATURE_CATALOG, V7_FEATURES } from '@/config/v7-features'

import { V7HeroPanel, V7SectionPanel, V7Shell } from '../v7-ui'

function flagValue(value: boolean) {
  return value ? 'true' : 'false'
}

export default function V7FlagsPage() {
  const enabledCount = V7_FEATURE_CATALOG.filter((feature) => V7_FEATURES[feature.name]).length

  return (
    <V7Shell>
      <V7HeroPanel
        kicker="Flag registry"
        title="V7 的开关面板，继续保持"
        titleAccent="运行态一致"
        summary="当前环境下所有 V7 开关的默认态与控制目标都在这里。和其他子页一样，这里也采用同一套深色控制台视觉。"
        primaryHref="/v7"
        primaryLabel="Back to control center"
        secondaryHref="/v7/docs/release-manifest"
        secondaryLabel="Open release manifest"
        metrics={[
          { label: 'Flags', value: String(V7_FEATURE_CATALOG.length), hint: 'registered' },
          { label: 'ON', value: String(enabledCount), hint: 'enabled' },
          { label: 'OFF', value: String(V7_FEATURE_CATALOG.length - enabledCount), hint: 'default-off' },
        ]}
        sideTitle="Routing"
        sideItems={['Control center', 'Docs hub', 'Release manifest']}
        sideStats={[
          { label: 'Mode', value: 'opt-in', hint: 'via env' },
          { label: 'Boundary', value: 'GA', hint: 'customer visible' },
          { label: 'Status', value: 'stable', hint: 'shared shell' },
        ]}
      />

      <V7SectionPanel
        kicker="Registry"
        title="Flag table"
        summary="保留表格信息密度，但把表面材质切成和控制台一致的暗色版本。"
      >
        <div className="overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/20">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-[0.18em] text-slate-400">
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
                  <tr key={feature.name} className="border-t border-white/10">
                    <td className="px-4 py-3 font-medium text-white">{feature.label}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-300">{feature.env}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-100">
                        {flagValue(current)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{feature.stage}</td>
                    <td className="px-4 py-3 text-slate-300">{feature.href}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </V7SectionPanel>
    </V7Shell>
  )
}
