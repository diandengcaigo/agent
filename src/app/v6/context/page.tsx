import { isV6Enabled } from '@/config/v6-features'

export default function ContextFabricPage() {
  const enabled = isV6Enabled('contextFabric')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">Context Fabric</h1>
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
        Context Fabric 是跨会话、跨 Agent 的上下文编织层。它让 Agent 能够记住
        过去的交互、共享状态，并在不同任务间保持上下文一致性。
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">持久化记忆</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            关键上下文自动持久化到向量存储，支持长期记忆检索。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">跨 Agent 共享</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Agent 之间可以安全地共享上下文片段，避免重复传递信息。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">上下文窗口优化</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            智能截断与压缩，在有限的窗口内保留最有价值的信息。
          </p>
        </div>
      </div>
    </div>
  )
}
