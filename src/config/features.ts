/**
 * Feature Flag 配置
 * V1/V2 已释放能力默认开启，环境变量 AGENTHUB_FEATURES 可覆盖（逗号分隔的 feature=true/false）。
 */

// ─── 类型 ─────────────────────────────────────────
export type FeatureFlag =
  | 'projectWizard'
  | 'taskGraph'
  | 'approvalCenter'
  | 'artifactStudio'
  | 'recoveryCenter'
  | 'goldenPath'
  | 'mobileApi'
  | 'pwa'
  | 'githubPr'
  | 'mcpExternalTools'
  | 'workerDistributed'
  | 'webhook'
  | 'cron'
  | 'notification'
  | 'electron'
  | 'audit'
  // V2 Feature Flags
  | 'mobileApproval'
  | 'mcpControlled'
  | 'workerLite'
  | 'templatesExport'
  | 'feedbackTelemetry'

export type FeatureFlags = Record<FeatureFlag, boolean>

// ─── 默认配置 ─────────────────────────────────────
// V1 Stable — 主链路功能，默认开启
const V1_STABLE: FeatureFlag[] = [
  'projectWizard',
  'taskGraph',
  'approvalCenter',
  'artifactStudio',
  'recoveryCenter',
  'goldenPath',
  'electron',
  'audit',
  // V2 灰度批次 1 — Mobile Approval
  'mobileApproval',
  // V2 灰度批次 2 — GitHub PR Workflow
  'githubPr',
  // V2 灰度批次 3 — MCP Controlled Extension
  'mcpControlled',
  // V2 灰度批次 4 — Automation (Notification + Webhook + Cron)
  'notification',
  'webhook',
  'cron',
  // V2 灰度批次 5 — Worker + Export + Feedback
  'workerLite',
  'templatesExport',
  'feedbackTelemetry',
]

// V2 释放 — 早期隐藏能力，现已默认开放
const V2_RELEASED: FeatureFlag[] = [
  'mobileApi',
  'pwa',
  'mcpExternalTools',
  'workerDistributed',
]

// ─── 构建 Flags ────────────────────────────────────
export function buildFeatureFlags(overrides?: Partial<FeatureFlags>): FeatureFlags {
  const defaults: FeatureFlags = {} as FeatureFlags
  for (const flag of V1_STABLE) defaults[flag] = true
  for (const flag of V2_RELEASED) defaults[flag] = true

  // 环境变量覆盖
  const envStr = process.env.AGENTHUB_FEATURES
  if (envStr) {
    for (const part of envStr.split(',')) {
      const [key, val] = part.split('=')
      if (key && val !== undefined && key in defaults) {
        ;(defaults as Record<string, boolean>)[key] = val === 'true'
      }
    }
  }

  // 代码层覆盖
  if (overrides) {
    Object.assign(defaults, overrides)
  }

  return defaults
}

// ─── 单例 ──────────────────────────────────────────
let _cached: FeatureFlags | null = null
export function getFeatureFlags(): FeatureFlags {
  if (!_cached) {
    _cached = buildFeatureFlags()
  }
  return _cached
}

export function isEnabled(flag: FeatureFlag): boolean {
  return getFeatureFlags()[flag]
}
