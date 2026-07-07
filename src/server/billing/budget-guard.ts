/**
 * BudgetGuard — V4 POC-5 Cost Guard: budget management & cost control.
 *
 * 为不同实体（项目、Agent、租户）设置预算上限，
 * 支持超额检查、阻断告警与通知。
 *
 * POC 阶段使用内存存储，后续可替换为 DB 持久化。
 */
import { costMeter } from '@/server/billing/cost-meter'

// ─── Types ──────────────────────────────────────────────────

export type EntityType = 'tenant' | 'project' | 'agent'

export type BudgetPeriod = 'daily' | 'weekly' | 'monthly' | 'total'

export interface BudgetConfig {
  entityId: string
  entityType: EntityType
  /** 预算上限（成本，微美元 / micros） */
  limit: number
  period: BudgetPeriod
  /** 告警阈值比例 (0-1)，例如 0.8 = 80% 时触发告警 */
  alertThreshold: number
  /** 是否启用超额阻断 */
  blockOnOverflow: boolean
  createdAt: number
  updatedAt: number
}

export interface BudgetStatus {
  config: BudgetConfig
  currentCost: number
  usageRatio: number
  isOverLimit: boolean
  shouldAlert: boolean
  isBlocked: boolean
  periodStart: number
  periodEnd: number
}

export interface BudgetAlert {
  entityId: string
  entityType: EntityType
  limit: number
  currentCost: number
  usageRatio: number
  message: string
  alertType: 'warning' | 'critical'
  timestamp: number
}

// ─── Error ──────────────────────────────────────────────────

export class BudgetGuardError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'BUDGET_NOT_FOUND'
      | 'BUDGET_OVER_LIMIT'
      | 'BUDGET_ALREADY_EXISTS'
      | 'INVALID_LIMIT',
  ) {
    super(message)
    this.name = 'BudgetGuardError'
  }
}

// ─── BudgetGuard ────────────────────────────────────────────

export class BudgetGuard {
  private budgets: Map<string, BudgetConfig> = new Map()
  private alerts: BudgetAlert[] = []
  /** 被阻断的 entity ID 集合 */
  private blockedEntities: Set<string> = new Set()

  /**
   * 为指定实体设置预算。
   * entityType: 'tenant' | 'project' | 'agent'
   */
  setBudget(
    entityId: string,
    entityType: EntityType,
    limit: number,
    period: BudgetPeriod,
    options?: {
      alertThreshold?: number
      blockOnOverflow?: boolean
    },
  ): BudgetConfig {
    if (limit <= 0) {
      throw new BudgetGuardError('limit must be positive', 'INVALID_LIMIT')
    }

    const key = this.budgetKey(entityId, entityType)
    const now = Date.now()

    const config: BudgetConfig = {
      entityId,
      entityType,
      limit,
      period,
      alertThreshold: options?.alertThreshold ?? 0.8,
      blockOnOverflow: options?.blockOnOverflow ?? false,
      createdAt: now,
      updatedAt: now,
    }

    this.budgets.set(key, config)
    return config
  }

  /**
   * 检查指定实体的预算状态。
   * 超额时触发告警记录，若启用阻断则标记阻断。
   */
  checkBudget(entityId: string, entityType?: EntityType): BudgetStatus {
    const config = this.findBudget(entityId, entityType)
    const periodRange = this.getPeriodRange(config.period)
    const currentCost = this.calculateCurrentCost(config, periodRange[0], periodRange[1])
    const usageRatio = config.limit > 0 ? currentCost / config.limit : 0
    const isOverLimit = usageRatio >= 1
    const shouldAlert = usageRatio >= config.alertThreshold

    if (shouldAlert) {
      this.recordAlert(config, currentCost, usageRatio, isOverLimit)
    }

    if (isOverLimit && config.blockOnOverflow) {
      this.blockedEntities.add(entityId)
    }

    return {
      config,
      currentCost,
      usageRatio,
      isOverLimit,
      shouldAlert,
      isBlocked: this.blockedEntities.has(entityId),
      periodStart: periodRange[0],
      periodEnd: periodRange[1],
    }
  }

  /**
   * 超额阻断 — 检查实体是否被阻断。
   * 如果被阻断则抛出 BudgetGuardError，用于阻止执行。
   */
  blockOnOverflow(entityId: string, entityType?: EntityType): void {
    const status = this.checkBudget(entityId, entityType)

    if (status.isBlocked) {
      throw new BudgetGuardError(
        `Budget exceeded for ${entityType ?? 'entity'} "${entityId}": ` +
          `${status.currentCost} >= ${status.config.limit} (limit)`,
        'BUDGET_OVER_LIMIT',
      )
    }
  }

  /**
   * 移除预算配置。
   */
  removeBudget(entityId: string, entityType: EntityType): boolean {
    const key = this.budgetKey(entityId, entityType)
    this.blockedEntities.delete(entityId)
    return this.budgets.delete(key)
  }

  /**
   * 清除所有阻断标记（用于手动恢复）。
   */
  unblock(entityId: string): void {
    this.blockedEntities.delete(entityId)
  }

  /**
   * 获取所有预算告警记录。
   */
  getAlerts(): BudgetAlert[] {
    return [...this.alerts]
  }

  /**
   * 获取所有预算配置。
   */
  getAllBudgets(): BudgetConfig[] {
    return Array.from(this.budgets.values())
  }

  /**
   * 清除所有数据（测试用）。
   */
  clear(): void {
    this.budgets.clear()
    this.alerts = []
    this.blockedEntities.clear()
  }

  // ─── Private ────────────────────────────────────────────────

  private budgetKey(entityId: string, entityType: EntityType): string {
    return `${entityType}:${entityId}`
  }

  private findBudget(entityId: string, entityType?: EntityType): BudgetConfig {
    // Try with the given entityType first
    if (entityType) {
      const key = this.budgetKey(entityId, entityType)
      const config = this.budgets.get(key)
      if (config) return config
    }

    // Try all entityTypes
    for (const config of Array.from(this.budgets.values())) {
      if (config.entityId === entityId) {
        return config
      }
    }

    throw new BudgetGuardError(
      `No budget found for entity "${entityId}"`,
      'BUDGET_NOT_FOUND',
    )
  }

  private getPeriodRange(period: BudgetPeriod): [number, number] {
    const now = Date.now()

    switch (period) {
      case 'daily': {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const end = new Date()
        end.setHours(23, 59, 59, 999)
        return [start.getTime(), end.getTime()]
      }
      case 'weekly': {
        const start = new Date()
        const day = start.getDay()
        const diff = start.getDate() - day + (day === 0 ? -6 : 1) // Monday
        start.setDate(diff)
        start.setHours(0, 0, 0, 0)
        const end = new Date(start)
        end.setDate(end.getDate() + 6)
        end.setHours(23, 59, 59, 999)
        return [start.getTime(), end.getTime()]
      }
      case 'monthly': {
        const start = new Date()
        start.setDate(1)
        start.setHours(0, 0, 0, 0)
        const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999)
        return [start.getTime(), end.getTime()]
      }
      case 'total':
        return [0, now]
    }
  }

  private calculateCurrentCost(config: BudgetConfig, from: number, to: number): number {
    try {
      switch (config.entityType) {
        case 'project':
          return costMeter.getProjectCost(config.entityId, from, to).totalCost
        case 'tenant':
          return costMeter.getTenantCost(config.entityId, from, to).totalCost
        case 'agent':
          return costMeter.getAgentCost(config.entityId, from, to).totalCost
      }
    } catch {
      // If no usage data exists yet, cost is 0
      return 0
    }
  }

  private recordAlert(
    config: BudgetConfig,
    currentCost: number,
    usageRatio: number,
    isOverLimit: boolean,
  ): void {
    const alert: BudgetAlert = {
      entityId: config.entityId,
      entityType: config.entityType,
      limit: config.limit,
      currentCost,
      usageRatio,
      message: isOverLimit
        ? `Budget exceeded: ${currentCost} >= ${config.limit} (${(usageRatio * 100).toFixed(1)}%)`
        : `Budget warning: ${(usageRatio * 100).toFixed(1)}% used (threshold: ${(config.alertThreshold * 100).toFixed(0)}%)`,
      alertType: isOverLimit ? 'critical' : 'warning',
      timestamp: Date.now(),
    }
    this.alerts.push(alert)
  }
}

// ─── Singleton ──────────────────────────────────────────────

/** 全局单例 BudgetGuard。 */
export const budgetGuard = new BudgetGuard()
