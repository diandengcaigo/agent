import { isV6Enabled } from '@/config/v6-features'
import { getV6ReplayState } from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default async function ReplayCausalityPage() {
  const enabled = isV6Enabled('replayCausality')
  const snapshot = await getV6ReplayState()
  const nodeCount = snapshot.graph?.eventCount ?? 0

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Replay / Causality</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里能记录事件、重放运行并查看因果图，已经是一个可回放的控制面，而不是纯介绍页。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Record event</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="replay" />
            <input type="hidden" name="action" value="record" />
            <input type="hidden" name="returnTo" value="/v6/replay" />
            <label className="grid gap-1 text-sm">
              Run ID
              <input name="runId" defaultValue={snapshot.runId} className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Event type
              <input name="eventType" defaultValue="manual.event" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Parent ID
              <input name="parentId" defaultValue="evt-step-2" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Input JSON
              <textarea name="input" defaultValue='{"step":"review"}' className="min-h-[90px] rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <label className="grid gap-1 text-sm">
              Output JSON
              <textarea name="output" defaultValue='{"status":"ok"}' className="min-h-[90px] rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Record</button>
          </form>

          <form className="mt-6 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="replay" />
            <input type="hidden" name="action" value="replay" />
            <input type="hidden" name="returnTo" value="/v6/replay" />
            <label className="grid gap-1 text-sm">
              Run ID
              <input name="runId" defaultValue={snapshot.runId} className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Replay now</button>
          </form>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Current replay snapshot</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Run {snapshot.runId} has {nodeCount} event(s) in its causality graph.
          </p>
          <div className="mt-4 grid gap-3">
            {snapshot.graph ? (
              <article className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold">Root event</h3>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{snapshot.graph.root.status}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground font-mono">{snapshot.graph.rootId}</p>
                <p className="mt-2 text-sm text-muted-foreground">Children: {snapshot.graph.root.children.length}</p>
              </article>
            ) : (
              <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                No graph has been built yet.
              </div>
            )}
          </div>

          <h3 className="mt-6 text-lg font-semibold">Replay outputs</h3>
          <div className="mt-3 grid gap-2">
            {snapshot.outputs.map((output, index) => (
              <pre key={index} className="overflow-auto rounded-xl border bg-muted/40 p-3 text-xs">
                {JSON.stringify(output, null, 2)}
              </pre>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
