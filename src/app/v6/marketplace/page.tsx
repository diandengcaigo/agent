import { isV6Enabled } from '@/config/v6-features'
import { seedDefaultMarketplacePlugins } from '@/server/plugin/marketplace-seed'

export const dynamic = 'force-dynamic'

function formatPermissions(permissions: string[]): string {
  return permissions.length > 0 ? permissions.join(', ') : 'none'
}

export default function MarketplacePage() {
  const enabled = isV6Enabled('marketplace3')
  const snapshot = seedDefaultMarketplacePlugins()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketplace 3.0</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里直接读取已注册插件清单，不再只是一个空白占位。示例插件会被种入注册表并显示风险与权限。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {enabled ? 'feature-flag on' : 'feature-flag off'}
          </span>
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {snapshot.total} plugin(s)
          </span>
        </div>
      </div>

      <section className="mt-8 grid gap-4 xl:grid-cols-3">
        {snapshot.plugins.map((plugin) => (
          <article key={plugin.manifest.name} className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{plugin.manifest.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  v{plugin.manifest.version} · {plugin.manifest.author}
                </p>
              </div>
              <span className="rounded-full border px-2.5 py-1 text-xs font-medium uppercase">
                {plugin.manifest.riskLevel}
              </span>
            </div>

            <p className="mt-3 text-sm text-muted-foreground">{plugin.manifest.description}</p>

            <dl className="mt-4 grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Active</dt>
                <dd>{plugin.active ? 'yes' : 'no'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Permissions</dt>
                <dd className="text-right text-xs">{formatPermissions(plugin.manifest.permissions)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Entrypoint</dt>
                <dd className="font-mono text-xs">{plugin.manifest.entrypoint}</dd>
              </div>
            </dl>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Active plugins:</span>{' '}
            <span className="font-semibold">{snapshot.active}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Risk buckets:</span>{' '}
            <span className="font-semibold">{Object.entries(snapshot.byRiskLevel).map(([k, v]) => `${k}:${v}`).join(' · ') || 'none'}</span>
          </div>
        </div>
      </section>
    </div>
  )
}
