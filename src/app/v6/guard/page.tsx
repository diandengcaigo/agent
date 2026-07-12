import { isV6Enabled } from '@/config/v6-features'
import { getV6GuardAssessments } from '@/server/v6-control-plane'

export const dynamic = 'force-dynamic'

export default function AutonomyGuardPage() {
  const enabled = isV6Enabled('autonomyGuard')
  const assessments = getV6GuardAssessments()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Autonomy Guard</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里可以直接评估、批准、拒绝和升级一个动作，不再只是说明安全边界。
          </p>
        </div>

        <span className={`inline-block w-fit rounded-full px-3 py-1 text-sm font-medium ${enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <section className="mt-8 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Assess action</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="guard" />
            <input type="hidden" name="action" value="assess" />
            <input type="hidden" name="returnTo" value="/v6/guard" />
            <label className="grid gap-1 text-sm">
              Type
              <input name="type" defaultValue="write" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Resource
              <input name="resource" defaultValue="workspace" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Agent ID
              <input name="agentId" defaultValue="agent-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Org ID
              <input name="orgId" defaultValue="org-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Input JSON
              <textarea name="input" defaultValue='{"path":"./workspace"}' className="min-h-[96px] rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Assess</button>
          </form>

          <form className="mt-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="guard" />
            <input type="hidden" name="action" value="escalate" />
            <input type="hidden" name="returnTo" value="/v6/guard" />
            <input type="hidden" name="type" value="deploy" />
            <input type="hidden" name="resource" value="production" />
            <input type="hidden" name="agentId" value="agent-demo" />
            <input type="hidden" name="orgId" value="org-demo" />
            <input type="hidden" name="input" value='{"target":"production"}' />
            <button className="rounded-full border px-4 py-2 text-sm font-medium">Escalate sample</button>
          </form>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Approval actions</h2>
          <form className="mt-4 grid gap-3" method="post" action="/api/v6/control">
            <input type="hidden" name="domain" value="guard" />
            <input type="hidden" name="returnTo" value="/v6/guard" />
            <label className="grid gap-1 text-sm">
              Action type
              <input name="type" defaultValue="write" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Resource
              <input name="resource" defaultValue="workspace" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Agent ID
              <input name="agentId" defaultValue="agent-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Org ID
              <input name="orgId" defaultValue="org-demo" className="rounded-lg border bg-background px-3 py-2 font-mono" />
            </label>
            <label className="grid gap-1 text-sm">
              Approver / reason
              <input name="approver" defaultValue="operator" className="rounded-lg border bg-background px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              Input JSON
              <textarea name="input" defaultValue='{"path":"./workspace"}' className="min-h-[96px] rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="submit" name="action" value="approve" className="rounded-full border px-4 py-2 text-sm font-medium">
                Approve
              </button>
              <button type="submit" name="action" value="deny" className="rounded-full border px-4 py-2 text-sm font-medium">
                Deny
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="text-xl font-semibold">Recent assessments</h2>
        <div className="mt-4 grid gap-3">
          {assessments.length > 0 ? assessments.map((assessment) => (
            <article key={`${assessment.action.agentId}-${assessment.action.type}-${assessment.action.resource}-${assessment.assessedAt}`} className="rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{assessment.action.type} / {assessment.action.resource}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {assessment.action.agentId} · {assessment.action.orgId}
                  </p>
                </div>
                <span className="rounded-full border px-2.5 py-1 text-xs uppercase">{assessment.riskLevel}</span>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                score {assessment.riskScore} · approval {assessment.requiresApproval ? 'required' : 'not required'} · approved {String(assessment.approved)}
              </p>
              {assessment.reasons.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                  {assessment.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              ) : null}
            </article>
          )) : (
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              还没有评估记录，先提交一个动作。
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
