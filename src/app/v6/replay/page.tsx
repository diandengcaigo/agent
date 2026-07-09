import { isV6Enabled } from '@/config/v6-features'

export default function ReplayCausalityPage() {
  const enabled = isV6Enabled('replayCausality')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">Replay / Causality</h1>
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
        事件溯源与因果回放引擎。每一次 Agent 决策、每一次 API 调用都被记录为事件，
        支持按因果链回溯，快速定位问题根因。
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">事件溯源</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            所有运行事件以不可变事件流形式存储，支持时间点回溯。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">因果图分析</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            自动构建事件因果依赖图，可视化展示决策路径。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">运行回放</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            按项目维度重新执行历史事件序列，用于调试与问题复现。
          </p>
        </div>
      </div>
    </div>
  )
}
