/**
 * CostMeter — V4 POC-5 Cost Guard: usage recording & cost attribution.
 *
 * Records resource usage per tenant/project/agent and provides
 * aggregation queries for cost analysis and attribution.
 *
 * POC 阶段使用内存存储，后续可替换为 DB 持久化。
 */
import { newId } from '@/server/ids'

// ─── Types ──────────────────────────────────────────────────

export interface UsageRecord {
  id: string
  tenantId: string
  projectId: string
  agentId: string
  resource: string
  amount: number
  cost: number
  timestamp: number
}

export interface CostSummary {
  totalCost: number
  totalAmount: number
  resourceBreakdown: Record<string, { amount: number; cost: number }>
  recordCount: number
  from: number
  to: number
}

export interface AggregatedCost {
  entityId: string
  entityType: 'tenant' | 'project' | 'agent'
  totalCost: number
  totalAmount: number
  recordCount: number
}

// ─── Error ──────────────────────────────────────────────────

export class CostMeterError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'INVALID_DATE_RANGE'
      | 'NO_USAGE_DATA',
  ) {
    super(message)
    this.name = 'CostMeterError'
  }
}

// ─── CostMeter ──────────────────────────────────────────────

export class CostMeter {
  private records: Map<string, UsageRecord> = new Map()

  /**
   * 记录一次资源用量与成本。
   * 支持按组织（tenant）、项目（project）、Agent（agent）归因。
   */
  recordUsage(
    tenantId: string,
    projectId: string,
    agentId: string,
    resource: string,
    amount: number,
    cost: number,
  ): UsageRecord {
    const record: UsageRecord = {
      id: newId('usage'),
      tenantId,
      projectId,
      agentId,
      resource,
      amount,
      cost,
      timestamp: Date.now(),
    }
    this.records.set(record.id, record)
    return record
  }

  /**
   * 查询指定项目的成本汇总（时间范围）。
   */
  getProjectCost(projectId: string, from: number, to: number): CostSummary {
    if (from >= to) throw new CostMeterError('from must be before to', 'INVALID_DATE_RANGE')
    return this.aggregate((r) => r.projectId === projectId && r.timestamp >= from && r.timestamp <= to)
  }

  /**
   * 查询指定租户/组织的成本汇总（时间范围）。
   */
  getTenantCost(tenantId: string, from: number, to: number): CostSummary {
    if (from >= to) throw new CostMeterError('from must be before to', 'INVALID_DATE_RANGE')
    return this.aggregate((r) => r.tenantId === tenantId && r.timestamp >= from && r.timestamp <= to)
  }

  /**
   * 查询指定 Agent 的成本汇总（时间范围）。
   */
  getAgentCost(agentId: string, from: number, to: number): CostSummary {
    if (from >= to) throw new CostMeterError('from must be before to', 'INVALID_DATE_RANGE')
    return this.aggregate((r) => r.agentId === agentId && r.timestamp >= from && r.timestamp <= to)
  }

  /**
   * 按 entity 类型归因聚合（Top-N 分析）。
   */
  getAttribution(
    entityType: 'tenant' | 'project' | 'agent',
    from: number,
    to: number,
  ): AggregatedCost[] {
    if (from >= to) throw new CostMeterError('from must be before to', 'INVALID_DATE_RANGE')

    const groupMap = new Map<string, { totalCost: number; totalAmount: number; count: number }>()

    for (const record of Array.from(this.records.values())) {
      if (record.timestamp < from || record.timestamp > to) continue

      const key = entityType === 'tenant'
        ? record.tenantId
        : entityType === 'project'
          ? record.projectId
          : record.agentId

      const group = groupMap.get(key) ?? { totalCost: 0, totalAmount: 0, count: 0 }
      group.totalCost += record.cost
      group.totalAmount += record.amount
      group.count++
      groupMap.set(key, group)
    }

    return Array.from(groupMap.entries())
      .map(([entityId, g]) => ({
        entityId,
        entityType,
        totalCost: g.totalCost,
        totalAmount: g.totalAmount,
        recordCount: g.count,
      }))
      .sort((a, b) => b.totalCost - a.totalCost)
  }

  /**
   * 获取所有用量记录（用于测试 / 审查）。
   */
  getAllRecords(): UsageRecord[] {
    return Array.from(this.records.values()).sort((a, b) => a.timestamp - b.timestamp)
  }

  /**
   * 清除数据（测试用）。
   */
  clear(): void {
    this.records.clear()
  }

  // ─── Private ────────────────────────────────────────────────

  private aggregate(predicate: (r: UsageRecord) => boolean): CostSummary {
    const matched: UsageRecord[] = Array.from(this.records.values()).filter(predicate)
    let totalCost = 0
    let totalAmount = 0

    for (const record of matched) {
      totalCost += record.cost
      totalAmount += record.amount
    }

    if (matched.length === 0) {
      throw new CostMeterError('no usage data found for the given filters', 'NO_USAGE_DATA')
    }

    const resourceBreakdown: Record<string, { amount: number; cost: number }> = {}
    for (const r of matched) {
      const entry = resourceBreakdown[r.resource] ?? { amount: 0, cost: 0 }
      entry.amount += r.amount
      entry.cost += r.cost
      resourceBreakdown[r.resource] = entry
    }

    const timestamps = matched.map((r) => r.timestamp)
    return {
      totalCost,
      totalAmount,
      resourceBreakdown,
      recordCount: matched.length,
      from: Math.min(...timestamps),
      to: Math.max(...timestamps),
    }
  }
}

// ─── Singleton ──────────────────────────────────────────────

/** 全局单例 CostMeter，可在整个应用中使用。 */
export const costMeter = new CostMeter()
