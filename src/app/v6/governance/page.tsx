import { isV6Enabled } from '@/config/v6-features'
import { PolicyEngine } from '@/server/policy/policy-engine'

export const dynamic = 'force-dynamic'

const SAMPLE_CASES = [
  {
    title: 'Read-only file inspection',
    action: { riskLevel: 'low', sideEffectClass: 'read', toolName: 'fs_read' },
    context: { userId: 'operator', role: 'member', timestamp: '2026-07-12T10:05:00.000Z' },
  },
  {
    title: 'Guest shell command',
    action: { riskLevel: 'high', sideEffectClass: 'shell', toolName: 'bash' },
    context: { userId: 'guest-1', role: 'guest', timestamp: '2026-07-12T10:05:00.000Z' },
  },
  {
    title: 'After-hours medium-risk edit',
    action: { riskLevel: 'medium', sideEffectClass: 'write', toolName: 'write_file' },
    context: { userId: 'operator', role: 'member', timestamp: '2026-07-12T23:12:00.000Z' },
  },
] as const

export default function GovernancePage() {
  const enabled = isV6Enabled('governance2')
  const policyEngine = new PolicyEngine()
  const rules = policyEngine.getRules()
  const evaluations = SAMPLE_CASES.map((sample) => ({
    ...sample,
    result: policyEngine.evaluate(sample.action as Record<string, unknown>, sample.context),
  }))

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Governance 2.0</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            页面直接读取策略引擎的真实规则，并展示几组样例评估结果。现在它不是空壳说明，而是可复核的治理面。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {enabled ? 'feature-flag on' : 'feature-flag off'}
          </span>
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {rules.length} rule(s)
          </span>
        </div>
      </div>

      <section className="mt-8 grid gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Policy rules</h2>
          <div className="mt-4 grid gap-3">
            {rules.map((rule) => (
              <article key={rule.id} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{rule.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{rule.action.reason}</p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs font-medium">
                    {rule.action.effect}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full border px-2 py-1">priority {rule.priority}</span>
                  <span className="rounded-full border px-2 py-1">{rule.enabled ? 'enabled' : 'disabled'}</span>
                  <span className="rounded-full border px-2 py-1">{rule.conditions.length} condition(s)</span>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="text-xl font-semibold">Sample evaluations</h2>
          <div className="mt-4 grid gap-3">
            {evaluations.map((sample) => (
              <article key={sample.title} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{sample.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {sample.result.explanation}
                    </p>
                  </div>
                  <span className="rounded-full border px-2.5 py-1 text-xs font-medium uppercase">
                    {sample.result.action}
                  </span>
                </div>

                <dl className="mt-3 grid gap-2 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between gap-3">
                    <dt>Matched rule</dt>
                    <dd className="font-medium text-foreground">
                      {sample.result.matchedRuleName ?? 'default deny'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt>Risk level</dt>
                    <dd>{String(sample.action.riskLevel)}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
