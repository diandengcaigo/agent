import { isV6Enabled } from '@/config/v6-features'

export default function AutonomyGuardPage() {
  const enabled = isV6Enabled('autonomyGuard')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-3xl font-bold tracking-tight">Autonomy Guard</h1>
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
        Autonomy Guard 为 Agent 的自主操作提供安全护栏。通过精细的权限控制、
        操作审计和边界约束，确保 Agent 在授权范围内安全执行。
      </p>

      <div className="mt-8 space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">权限控制</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            基于角色的访问控制 (RBAC)，精确限制 Agent 可执行的操作范围。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">操作审计</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            所有 Agent 操作均可追溯，形成不可篡改的审计日志。
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="font-semibold">边界约束</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            资源配额、执行超时、危险操作拦截等多种边界保护机制。
          </p>
        </div>
      </div>
    </div>
  )
}
