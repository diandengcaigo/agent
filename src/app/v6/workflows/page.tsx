import { isV6Enabled } from '@/config/v6-features'

export default function Workflow3Page() {
  const enabled = isV6Enabled('workflow3')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">Workflow 3.0</h1>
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
        第三代工作流引擎，基于 DAG 编排模型。支持条件分支、并行执行、
        人工审批节点，以及与外部系统的深度集成。
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">DAG 编排</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            有向无环图 (DAG) 定义任务依赖关系，自动推断执行顺序。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">条件与分支</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            支持条件判断、并行分支、循环节点，灵活应对复杂业务场景。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">人工审批</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            在工作流中嵌入人工审批步骤，支持多人会签、超时自动处理。
          </p>
        </div>
      </div>
    </div>
  )
}
