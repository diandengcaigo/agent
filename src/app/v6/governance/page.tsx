import { isV6Enabled } from '@/config/v6-features'

const CHECKLIST = [
  'Policy engine surface',
  'RBAC and resource controls',
  'Audit export output',
  'Compliance templates',
  'Operator docs and examples',
] as const

export default function GovernancePage() {
  const enabled = isV6Enabled('governance2')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Governance 2.0</h1>
          <p className="mt-2 text-muted-foreground">
            Governance 2.0 是 V6 的治理与合规模块。当前页面已作为 GA 路由暴露，但能力仍需按 customer-ready 标准逐步补齐。
          </p>
        </div>

        <div className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
          {enabled ? '已启用' : 'planned'}
        </div>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        {CHECKLIST.map((item) => (
          <div key={item} className="rounded-lg border bg-card p-4">
            <h3 className="font-semibold">{item}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              需要在 customer-ready 文档、权限策略和验证脚本中可复核。
            </p>
          </div>
        ))}
      </section>
    </div>
  )
}
