/**
 * POC-3 Trace Collector v2
 *
 * 基于 Drizzle ORM + SQLite 的 trace 数据写入器。
 * 将 agent run 和 span 数据异步批量写入 traces / trace_spans 表。
 *
 * 设计要点：
 *  - startTrace / startSpan 立即在内存创建记录
 *  - 批量写入每 500ms 或累计 50 条写入一次
 *  - 使用 EventBus 订阅 run.start / run.end 事件自动创建/结束 trace
 *  - 参考 trace-service.ts 的 span 管理接口，但改为 DB 持久化
 */

import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { TraceInsert, TraceSpanInsert } from '@/db/schema'
import { newId } from '@/server/ids'

import type { StreamEvent } from '@/shared/types'

// ─── 类型 ───────────────────────────────────────────────────────

export type SpanType =
  | 'agent_run'
  | 'adapter_call'
  | 'tool_exec'
  | 'llm_inference'
  | 'artifact_write'

export type SpanStatus = 'ok' | 'error'

export type TraceStatus = 'running' | 'completed' | 'failed'

/** 内存中的待写入记录 */
interface PendingRow {
  kind: 'trace' | 'span'
  data: TraceInsert | TraceSpanInsert
}

// ─── TraceCollector ─────────────────────────────────────────────

export class TraceCollector {
  private pending: PendingRow[] = []
  private flushTimer: ReturnType<typeof setInterval> | null = null
  private unsub?: () => void

  /** traceId → runId 映射（用于 endTraceByRunId 快速查找） */
  private traceRunMap = new Map<string, string>()

  /** 每 500ms 自动 flush */
  private readonly FLUSH_INTERVAL_MS = 500
  /** 累计 50 条立即 flush */
  private readonly FLUSH_BATCH_SIZE = 50

  /** 内存中的 trace 状态（用于 endTrace 时自动计算 totalDurationMs） */
  private activeTraces = new Map<
    string,
    { startedAt: number; endedAt: number | null }
  >()
  /** 内存中的 span 状态（用于 endSpan 时计算 durationMs） */
  private activeSpans = new Map<string, { startedAt: number }>()

  // ── 生命周期 ──────────────────────────────────────────────

  start(): void {
    if (this.flushTimer) return
    this.flushTimer = setInterval(() => {
      this.flush().catch((err) => {
        console.error('[TraceCollector] flush error:', err)
      })
    }, this.FLUSH_INTERVAL_MS)

    // 确保 timer 不阻止进程退出
    if (
      this.flushTimer &&
      typeof this.flushTimer === 'object' &&
      'unref' in this.flushTimer
    ) {
      ;(this.flushTimer as ReturnType<typeof setInterval>).unref()
    }
  }

  stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }
    // 停止前 flush 剩余数据
    this.flush().catch((err) => {
      console.error('[TraceCollector] final flush error:', err)
    })
    this.unsub?.()
    this.unsub = undefined
  }

  // ── 订阅 EventBus ────────────────────────────────────────

  /** 注册 EventBus 订阅，自动创建/结束 trace */
  subscribeToEventBus(eventBus: {
    subscribe: (
      listener: (event: StreamEvent) => void,
    ) => () => void
  }): void {
    this.unsub = eventBus.subscribe((event) => {
      if (event.type === 'run.start') {
        this.startTrace(event.runId, event.agentId)
      } else if (event.type === 'run.end') {
        this.endTraceByRunId(
          event.runId,
          event.status === 'complete' ? 'completed' : 'failed',
        )
      }
    })
  }

  // ── Trace 操作 ───────────────────────────────────────────

  /**
   * 创建 trace + 对应的 root span。
   * 返回 traceId（同时也是 root spanId）。
   */
  startTrace(runId: string, agentId: string): string {
    const now = Date.now()
    const traceId = newId('trace')
    const rootSpanId = newId('span')

    const trace: TraceInsert = {
      id: traceId,
      runId,
      agentId,
      status: 'running',
      startedAt: now,
      endedAt: null,
      totalDurationMs: null,
      rootSpanId,
    }

    const span: TraceSpanInsert = {
      id: rootSpanId,
      traceId,
      parentSpanId: null,
      name: `run ${runId}`,
      spanType: 'agent_run',
      status: 'ok',
      startedAt: now,
      endedAt: null,
      durationMs: null,
      attributes: null,
      errorMessage: null,
    }

    this.enqueue({ kind: 'trace', data: trace })
    this.enqueue({ kind: 'span', data: span })

    this.traceRunMap.set(traceId, runId)
    this.activeTraces.set(traceId, { startedAt: now, endedAt: null })
    this.activeSpans.set(rootSpanId, { startedAt: now })

    return traceId
  }

  /**
   * 创建子 span。
   * traceId — 所属 trace；parentSpanId — 父 span（可为 null）；
   * name — span 名称；spanType — span 类型。
   * 返回 spanId。
   */
  startSpan(
    traceId: string,
    parentSpanId: string | null,
    name: string,
    spanType: SpanType,
  ): string {
    const now = Date.now()
    const spanId = newId('span')

    const span: TraceSpanInsert = {
      id: spanId,
      traceId,
      parentSpanId,
      name,
      spanType,
      status: 'ok',
      startedAt: now,
      endedAt: null,
      durationMs: null,
      attributes: null,
      errorMessage: null,
    }

    this.enqueue({ kind: 'span', data: span })
    this.activeSpans.set(spanId, { startedAt: now })

    return spanId
  }

  /**
   * 结束 span，计算 durationMs。
   */
  endSpan(spanId: string, status: SpanStatus, error?: string): void {
    const active = this.activeSpans.get(spanId)
    if (!active) {
      console.warn(`[TraceCollector] No active span found: ${spanId}`)
      return
    }

    const now = Date.now()
    const durationMs = now - active.startedAt

    this.pending.push({
      kind: 'span',
      data: {
        id: spanId,
        status,
        endedAt: now,
        durationMs,
        errorMessage: error ?? null,
      } as unknown as TraceSpanInsert,
    })

    this.activeSpans.delete(spanId)
  }

  /**
   * 结束 trace 及其所有活跃 span，计算 totalDurationMs。
   */
  endTrace(traceId: string, status: TraceStatus): void {
    const active = this.activeTraces.get(traceId)
    if (!active) {
      console.warn(`[TraceCollector] No active trace found: ${traceId}`)
      return
    }

    const now = Date.now()
    const totalDurationMs = now - active.startedAt

    this.pending.push({
      kind: 'trace',
      data: {
        id: traceId,
        status,
        endedAt: now,
        totalDurationMs,
      } as unknown as TraceInsert,
    })

    this.activeTraces.delete(traceId)
    this.traceRunMap.delete(traceId)
  }

  /**
   * 通过 runId 查找并结束 trace。
   * 适合从 EventBus 事件（如 run.end）调用。
   */
  private endTraceByRunId(
    runId: string,
    status: TraceStatus,
  ): void {
    // 从 traceRunMap 中反向查找 traceId
    for (const [traceId, mappedRunId] of this.traceRunMap) {
      if (mappedRunId === runId) {
        this.endTrace(traceId, status)
        return
      }
    }
  }

  // ── 内部方法 ─────────────────────────────────────────────

  private enqueue(row: PendingRow): void {
    this.pending.push(row)
    if (this.pending.length >= this.FLUSH_BATCH_SIZE) {
      // 非阻塞触发 flush
      this.flush().catch((err) => {
        console.error('[TraceCollector] batch flush error:', err)
      })
    }
  }

  /**
   * 将内存中的待写入记录批量写入 DB。
   * 对已存在的记录（endSpan / endTrace）使用 UPSERT 语义。
   */
  async flush(): Promise<void> {
    if (this.pending.length === 0) return

    const batch = this.pending.splice(0, this.FLUSH_BATCH_SIZE)
    const drizzle = db

    try {
      // 分离 trace 和 span 的插入与更新
      const traceInserts: TraceInsert[] = []
      const traceUpdates: TraceInsert[] = []
      const spanInserts: TraceSpanInsert[] = []
      const spanUpdates: TraceSpanInsert[] = []

      for (const row of batch) {
        if (row.kind === 'trace') {
          const data = row.data as TraceInsert
          // 如果有 endedAt 字段，说明是更新
          if (data.endedAt != null) {
            traceUpdates.push(data)
          } else {
            traceInserts.push(data)
          }
        } else {
          const data = row.data as TraceSpanInsert
          if (data.endedAt != null) {
            spanUpdates.push(data)
          } else {
            spanInserts.push(data)
          }
        }
      }

      // 批量插入
      if (traceInserts.length > 0) {
        await drizzle.insert(schema.traces).values(traceInserts)
      }
      if (spanInserts.length > 0) {
        await drizzle.insert(schema.traceSpans).values(spanInserts)
      }

      // 批量更新 trace
      for (const t of traceUpdates) {
        await drizzle
          .update(schema.traces)
          .set({
            status: t.status,
            endedAt: t.endedAt,
            totalDurationMs: t.totalDurationMs,
          })
          .where(eq(schema.traces.id, t.id))
      }

      // 批量更新 span
      for (const s of spanUpdates) {
        await drizzle
          .update(schema.traceSpans)
          .set({
            status: s.status,
            endedAt: s.endedAt,
            durationMs: s.durationMs,
            errorMessage: s.errorMessage,
          })
          .where(eq(schema.traceSpans.id, s.id))
      }
    } catch (err) {
      // 写入失败时重新入队
      this.pending.unshift(...batch)
      throw err
    }
  }

  /**
   * 获取当前 pending 队列长度（测试用途）。
   */
  pendingCount(): number {
    return this.pending.length
  }
}
