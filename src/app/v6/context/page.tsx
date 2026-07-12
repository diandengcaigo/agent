import { isV6Enabled } from '@/config/v6-features'
import { getContextFabricSnapshot } from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default function ContextFabricPage({
  searchParams,
}: {
  searchParams?: { q?: string }
}) {
  const enabled = isV6Enabled('contextFabric')
  const snapshot = getContextFabricSnapshot(searchParams?.q)

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Context Fabric</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里可以新增上下文源并重新搜索真实内容，展示的是活的索引，不是概念图。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Add source</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="context" />
            <input type="hidden" name="action" value="add-source" />
            <input type="hidden" name="returnTo" value="/v6/context" />
            <label className="grid gap-1 text-sm">
              Source type
              <select name="capabilityType" defaultValue="knowledge" className="rounded-lg border bg-background px-3 py-2">
                <option value="project">project</option>
                <option value="run">run</option>
                <option value="knowledge">knowledge</option>
                <option value="memory">memory</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Content
              <textarea name="content" defaultValue="A new context source with real content." className="min-h-[120px] rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Metadata JSON
              <textarea name="metadata" defaultValue='{"source":"manual"}' className="min-h-[96px] rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Add source</button>
          </form>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Search live index</h2>
          <form className="mt-4 grid gap-3" method="get" action="/v6/context">
            <label className="grid gap-1 text-sm">
              Query
              <input name="q" defaultValue={snapshot.query} className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">
              Refresh
            </button>
          </form>
          <p className="mt-4 text-sm text-muted-foreground">
            Current query: <span className="font-medium text-foreground">{snapshot.query}</span>
          </p>
        </div>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Registered sources</h2>
          <div className="mt-4 grid gap-3">
            {snapshot.sources.map((source) => (
              <article key={source.id} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{source.metadata?.title ? String(source.metadata.title) : source.type}</h3>
                    <p className="mt-1 text-xs text-muted-foreground font-mono">{source.id}</p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{source.type}</span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Org: {source.orgId}</p>
                <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{source.content || 'No indexed content yet.'}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Search results</h2>
          <div className="mt-4 grid gap-3">
            {snapshot.results.map((result) => (
              <article key={result.id} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{result.sourceId}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {result.type} · relevance {result.relevance}
                    </p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{result.orgId}</span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{result.snippet}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
