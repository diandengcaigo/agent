import { isV6Enabled } from '@/config/v6-features'

export default function FinOpsPage() {
  const enabled = isV6Enabled('finops3')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">FinOps 3.0</h1>
      <div className="mt-4">
        <span
          className={`inline-block rounded-full px-3 py-1 text-sm font-medium ${
            enabled
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {enabled ? '已启用' : '已禁用'}
        </span>
      </div>

      <p className="mt-6 text-muted-foreground">
        FinOps 3.0 提供全面的成本管控与优化能力，包括预算追踪、资源计费、
        费用分摊、以及成本预测，帮助团队在预算内高效运行。
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">预算追踪</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            实时监控成本消耗，超预算自动告警，防止意外支出。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">资源计费</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            按 Agent、项目、用户等多维度精确计费，成本透明可查。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">费用分摊</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            支持按比例、按使用量等多种分摊策略，轻松进行成本归集。
          </p>
        </div>
      </div>
    </div>
  )
}
