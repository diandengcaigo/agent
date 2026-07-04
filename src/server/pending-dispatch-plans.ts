import type { DispatchPlanItem, PendingDispatchPlan } from '@/shared/types'

import { eventBus } from './event-bus'
import { newPendingDispatchPlanId } from './ids'

type PlanValidator = (plan: DispatchPlanItem[]) => DispatchPlanItem[]

/** 用户对 pending 计划的决定，由 gate 的 resolver 回传给 Orchestrator run。 */
export type PlanReviewOutcome =
  | { kind: 'approve'; plan: DispatchPlanItem[] }
  | { kind: 'reject' }
  | { kind: 'revise'; feedback: string }

interface PendingEntry {
  pendingPlan: PendingDispatchPlan
  resolver: ((outcome: PlanReviewOutcome) => void) | null
  validator: PlanValidator
}

export class PendingDispatchPlanError extends Error {
  constructor(
    message: string,
    public readonly code: 'PENDING_DISPATCH_PLAN_NOT_FOUND' | 'PENDING_DISPATCH_PLAN_INVALID',
  ) {
    super(message)
    this.name = 'PendingDispatchPlanError'
  }
}

class PendingDispatchPlansStore {
  private map = new Map<string, PendingEntry>()

  register(args: {
    conversationId: string
    agentId: string
    runId: string
    plan: DispatchPlanItem[]
    validator: PlanValidator
  }): PendingDispatchPlan {
    const id = newPendingDispatchPlanId()
    const pendingPlan: PendingDispatchPlan = {
      id,
      conversationId: args.conversationId,
      agentId: args.agentId,
      runId: args.runId,
      plan: args.plan,
      createdAt: Date.now(),
    }
    this.map.set(id, {
      pendingPlan,
      resolver: null,
      validator: args.validator,
    })

    eventBus.publish({
      type: 'dispatch.plan.pending',
      conversationId: args.conversationId,
      timestamp: pendingPlan.createdAt,
      pendingPlan,
    })

    return pendingPlan
  }

  attachResolver(id: string, resolver: (outcome: PlanReviewOutcome) => void): void {
    const entry = this.map.get(id)
    if (entry) entry.resolver = resolver
  }

  get(id: string): PendingDispatchPlan | undefined {
    return this.map.get(id)?.pendingPlan
  }

  listByConversation(conversationId: string): PendingDispatchPlan[] {
    return Array.from(this.map.values())
      .filter((entry) => entry.pendingPlan.conversationId === conversationId)
      .map((entry) => entry.pendingPlan)
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  /** 批准：用已登记的（只读）计划执行；仍过一遍 validator 做防御性校验。 */
  approve(id: string): void {
    const entry = this.map.get(id)
    if (!entry) {
      throw new PendingDispatchPlanError('Pending dispatch plan not found', 'PENDING_DISPATCH_PLAN_NOT_FOUND')
    }

    let compiledPlan: DispatchPlanItem[]
    try {
      compiledPlan = entry.validator(entry.pendingPlan.plan)
    } catch (err) {
      throw new PendingDispatchPlanError(
        err instanceof Error ? err.message : String(err),
        'PENDING_DISPATCH_PLAN_INVALID',
      )
    }

    entry.resolver?.({ kind: 'approve', plan: compiledPlan })
    this.finalize(id, { approved: true })
  }

  /** 修改：把用户的自然语言反馈交回 Orchestrator 重排；当前 pending 作废（重排后会再发新的）。 */
  revise(id: string, feedback: string): void {
    const entry = this.map.get(id)
    if (!entry) {
      throw new PendingDispatchPlanError('Pending dispatch plan not found', 'PENDING_DISPATCH_PLAN_NOT_FOUND')
    }
    entry.resolver?.({ kind: 'revise', feedback })
    this.finalize(id, { approved: false, revising: true })
  }

  reject(id: string): void {
    const entry = this.map.get(id)
    if (!entry) {
      throw new PendingDispatchPlanError('Pending dispatch plan not found', 'PENDING_DISPATCH_PLAN_NOT_FOUND')
    }
    entry.resolver?.({ kind: 'reject' })
    this.finalize(id, { approved: false })
  }

  cancel(id: string): void {
    const entry = this.map.get(id)
    if (!entry) return
    entry.resolver?.({ kind: 'reject' })
    this.finalize(id, { approved: false })
  }

  private finalize(id: string, opts: { approved: boolean; revising?: boolean }): void {
    const entry = this.map.get(id)
    if (!entry) return
    this.map.delete(id)
    eventBus.publish({
      type: 'dispatch.plan.resolved',
      conversationId: entry.pendingPlan.conversationId,
      timestamp: Date.now(),
      pendingId: id,
      runId: entry.pendingPlan.runId,
      approved: opts.approved,
      ...(opts.revising ? { revising: true } : {}),
    })
  }
}

const globalForPDP = globalThis as unknown as {
  __agenthubPendingDispatchPlans?: PendingDispatchPlansStore
}

export const pendingDispatchPlans =
  globalForPDP.__agenthubPendingDispatchPlans ?? new PendingDispatchPlansStore()

if (!globalForPDP.__agenthubPendingDispatchPlans) {
  globalForPDP.__agenthubPendingDispatchPlans = pendingDispatchPlans
}
