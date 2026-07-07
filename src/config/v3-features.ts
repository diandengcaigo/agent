/**
 * V3 Feature Flag 配置
 *
 * 控制 V3 生产化阶段的基础设施和安全功能。
 * 与 `features.ts` 的 V1/V2 Feature Flag 正交：
 *   - V1/V2 flags → 前端 UI + 功能路由
 *   - V3 flags   → 后端基础设施 + 安全模式
 *
 * 所有 V3 功能默认关闭，通过环境变量 `AGENTHUB_V3_FEATURES` 按需开启。
 *
 * 用法：
 *   AGENTHUB_V3_FEATURES=postgresMode=true,dockerDeployMode=true pnpm dev
 */

// ─── 类型 ─────────────────────────────────────────
export type V3FeatureFlag =
  | 'postgresMode'          // PostgreSQL 作为生产数据库
  | 'dockerDeployMode'      // Docker Compose / Kubernetes 部署
  | 'oidcAuth'              // OIDC 身份认证
  | 'organizationModel'     // 组织 / 团队模型
  | 'rbacEnforcement'       // 基于角色的访问控制
  | 'postgresRls'           // PostgreSQL Row-Level Security
  | 'bullmqRuntime'         // BullMQ 任务队列
  | 'distributedWorker'     // 分布式 Worker 节点
  | 'teamWorkspace'         // 团队工作空间
  | 'orgAuditExport'        // 组织级审计导出

export type V3FeatureFlags = Record<V3FeatureFlag, boolean>

// ─── 默认配置 ─────────────────────────────────────
// 所有 V3 功能默认关闭，按灰度阶段逐步开启
const V3_DEFAULTS: V3FeatureFlags = {
  postgresMode: false,
  dockerDeployMode: false,
  oidcAuth: false,
  organizationModel: false,
  rbacEnforcement: false,
  postgresRls: false,
  bullmqRuntime: false,
  distributedWorker: false,
  teamWorkspace: false,
  orgAuditExport: false,
}

// ─── 构建 Flags ────────────────────────────────────
export function buildV3FeatureFlags(
  overrides?: Partial<V3FeatureFlags>,
): V3FeatureFlags {
  const flags: V3FeatureFlags = { ...V3_DEFAULTS }

  // 环境变量覆盖
  const envStr = process.env.AGENTHUB_V3_FEATURES
  if (envStr) {
    for (const part of envStr.split(',')) {
      const [key, val] = part.split('=')
      if (key && val !== undefined && key in V3_DEFAULTS) {
        ;(flags as Record<string, boolean>)[key] = val === 'true'
      }
    }
  }

  // 代码层覆盖
  if (overrides) {
    Object.assign(flags, overrides)
  }

  return flags
}

// ─── 单例 ──────────────────────────────────────────
let _cached: V3FeatureFlags | null = null

export function getV3FeatureFlags(): V3FeatureFlags {
  if (!_cached) {
    _cached = buildV3FeatureFlags()
  }
  return _cached
}

export function isV3Enabled(flag: V3FeatureFlag): boolean {
  return getV3FeatureFlags()[flag]
}

/**
 * 重置缓存（仅测试用）
 */
export function resetV3FeatureFlags(): void {
  _cached = null
}
