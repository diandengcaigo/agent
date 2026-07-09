import { isV6Enabled } from '@/config/v6-features'

export default function AgentNetworkPage() {
  const enabled = isV6Enabled('agentNetwork')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">Agent Network</h1>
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
        Agent Network 是 V6 的 Agent 协作基础设施。Agent 可以在此网络中注册自身能力，
        发现其他 Agent 的服务，接受任务委派，并接受全链路审计。
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">注册</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Agent 声明自身能力、领域、接口。注册信息全网可查。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">发现</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            按能力、领域、信任等级搜索可用的 Agent 服务。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">委派</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            任务自动路由到最适合的 Agent，支持负载均衡与故障转移。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">审计</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            每一次委派与执行都被记录，形成完整的 Agent 行为审计链。
          </p>
        </div>
      </div>
    </div>
  )
}
