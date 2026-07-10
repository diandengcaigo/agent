import { isV6Enabled } from '@/config/v6-features'

const CHECKLIST = [
  'Helm chart packaging',
  'K8s deployment path',
  'Drift detection report',
  'Rollback procedure',
  'Environment sync notes',
] as const

export default function GitOpsPage() {
  const enabled = isV6Enabled('gitopsDelivery')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">GitOps Delivery</h1>
          <p className="mt-2 text-muted-foreground">
            GitOps Delivery 负责把 V6 的声明式交付面收进一个可交付路由。当前仍保持 planned 口径，页面只暴露最小可验证信息。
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
              GA 前需要对应文档、部署清单或回滚说明能直接落地。
            </p>
          </div>
        ))}
      </section>
    </div>
  )
}
