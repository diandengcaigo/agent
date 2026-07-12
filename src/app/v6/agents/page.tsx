import { isV6Enabled } from '@/config/v6-features'
import { getAgentNetworkSnapshot } from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default function AgentNetworkPage() {
  const enabled = isV6Enabled('agentNetwork')
  const snapshot = getAgentNetworkSnapshot()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agent Network</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这个页面现在可以注册 Agent、发起委派，并查看真实委派链，不再只是能力说明。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Register agent</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="agents" />
            <input type="hidden" name="action" value="register" />
            <input type="hidden" name="returnTo" value="/v6/agents" />
            <label className="grid gap-1 text-sm">
              Name
              <input name="name" defaultValue={`Agent ${snapshot.agents.length + 1}`} className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Capabilities
              <input name="capabilities" defaultValue="plan,review" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Trust level
              <select name="trustLevel" defaultValue="low" className="rounded-lg border bg-background px-3 py-2">
                <option value="untrusted">untrusted</option>
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Register</button>
          </form>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Delegate task</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="agents" />
            <input type="hidden" name="action" value="delegate" />
            <input type="hidden" name="returnTo" value="/v6/agents" />
            <label className="grid gap-1 text-sm">
              Task ID
              <input name="taskId" defaultValue={snapshot.sampleTaskId} className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              From Agent ID
              <input name="fromAgentId" defaultValue={snapshot.agents[0]?.id ?? ''} className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              To Agent ID
              <input name="toAgentId" defaultValue={snapshot.agents[1]?.id ?? snapshot.agents[0]?.id ?? ''} className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Delegate</button>
          </form>
        </div>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Live agents</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {snapshot.agents.map((agent) => (
              <article key={agent.id} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{agent.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground font-mono">{agent.id}</p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{agent.status}</span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">Trust: {agent.trustLevel}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {agent.capabilities.map((capability) => (
                    <span key={`${agent.id}-${capability.name}`} className="rounded-full bg-muted px-2 py-1 text-xs">
                      {capability.name} · {capability.riskLevel}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Delegation chain</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Task {snapshot.sampleTaskId} currently has {snapshot.delegationChain.length} delegation hop(s).
          </p>
          <div className="mt-4 grid gap-3">
            {snapshot.delegationChain.map((hop, index) => (
              <article key={`${hop.taskId}-${hop.timestamp}`} className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">Hop {index + 1}</span>
                  <span className="text-xs text-muted-foreground">{new Date(hop.timestamp).toLocaleString()}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {hop.fromAgentId} → {hop.toAgentId}
                </p>
                {hop.reason ? <p className="mt-1 text-xs text-muted-foreground">{hop.reason}</p> : null}
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
