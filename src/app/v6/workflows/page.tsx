import { isV6Enabled } from '@/config/v6-features'
import {
  getWorkflowSnapshot,
} from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default function Workflow3Page() {
  const enabled = isV6Enabled('workflow3')
  const workflow = getWorkflowSnapshot()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workflow 3.0</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里能创建、运行、暂停、恢复和补偿一个真实工作流，已经不是流程说明了。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Workflow actions</h2>
          <div className="mt-4 grid gap-3">
            <form method="post" action="/api/v6/control">
              <input type="hidden" name="domain" value="workflows" />
              <input type="hidden" name="action" value="create" />
              <input type="hidden" name="returnTo" value="/v6/workflows" />
              <button className="w-full rounded-full border px-4 py-2 text-sm font-medium">Create new workflow</button>
            </form>
            <form method="post" action="/api/v6/control">
              <input type="hidden" name="domain" value="workflows" />
              <input type="hidden" name="action" value="start" />
              <input type="hidden" name="returnTo" value="/v6/workflows" />
              <button className="w-full rounded-full border px-4 py-2 text-sm font-medium">Start active workflow</button>
            </form>
            <form method="post" action="/api/v6/control" className="grid grid-cols-3 gap-2">
              <input type="hidden" name="domain" value="workflows" />
              <input type="hidden" name="returnTo" value="/v6/workflows" />
              <button name="action" value="pause" className="rounded-full border px-4 py-2 text-sm font-medium">Pause</button>
              <button name="action" value="resume" className="rounded-full border px-4 py-2 text-sm font-medium">Resume</button>
              <button name="action" value="compensate" className="rounded-full border px-4 py-2 text-sm font-medium">Compensate</button>
            </form>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Active workflow snapshot</h2>
          {workflow ? (
            <div className="mt-4 grid gap-3">
              <article className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{workflow.id}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">Run {workflow.runId}</p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{workflow.status}</span>
                </div>
              </article>

              {workflow.steps.map((step) => (
                <article key={step.id} className="rounded-xl border p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h4 className="font-medium">{step.label}</h4>
                      <p className="mt-1 text-xs text-muted-foreground font-mono">{step.id}</p>
                    </div>
                    <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{step.status}</span>
                  </div>
                  <pre className="mt-3 overflow-auto rounded-lg bg-muted/40 p-3 text-xs">
                    {JSON.stringify(step.output ?? step.input, null, 2)}
                  </pre>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              No workflow available.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
