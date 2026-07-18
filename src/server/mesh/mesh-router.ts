/**
 * MeshRouter — Mesh 路由中间件
 *
 * 在 AgentRunner 中拦截任务并决定本地/远程执行：
 *  - route(task)   — 根据可用 peer 的能力决定本地或远程
 *  - canHandle(task) — 包装 route，返回 boolean
 *  - execute(task)   — 远程执行（调用 MeshClient.invoke）
 *
 * 由 MESH_ENABLED env var 控制开关，默认关闭。
 */

import type { StreamEvent } from '@/shared/types'

import type { RunArgs } from '../agent-runner-types'
import type { MeshClient } from './mesh-client'
import type { MeshDiscoveryService } from './discovery'
import type { MeshTaskPayload } from './mesh-types'

// ─── Router Interface ──────────────────────────────────────

export interface MeshRouterOptions {
  client: MeshClient
  discovery: MeshDiscoveryService
}

// ─── MeshRouter 类 ─────────────────────────────────────────

export class MeshRouter {
  private client: MeshClient
  private discovery: MeshDiscoveryService

  constructor(options: MeshRouterOptions) {
    this.client = options.client
    this.discovery = options.discovery
  }

  /**
   * 判断任务应本地执行还是路由到远程 peer。
   *
   * 路由策略（v1，简单策略）：
   *  1. 无可用 peer → `'local'`
   *  2. 有 online peer → 返回第一个 online peer 的 nodeId
   *  3. 默认 → `'local'`
   *
   * 后续可扩展为基于 `agent.capabilities` 与 `peer.capabilities` 的匹配策略。
   */
  route(_task: RunArgs): 'local' | string {
    void _task // reserved for future capability-based routing
    const peers = this.discovery.getPeers()
    if (peers.length === 0) return 'local'

    const onlinePeers = peers.filter((p) => p.status === 'online')
    if (onlinePeers.length === 0) return 'local'

    // v1 简单策略：选第一个 online peer
    // TODO: 基于 agent capabilities 和 peer capabilities 做匹配
    return onlinePeers[0].nodeId
  }

  /**
   * 检查 MeshRouter 能否处理此任务。
   * 等价于 `route(task) !== 'local'`。
   */
  canHandle(task: RunArgs): boolean {
    return this.route(task) !== 'local'
  }

  /**
   * 在远程 peer 上执行任务。
   *
   * @throws 如果 `route()` 返回 `'local'` 则抛出错误
   * @returns 远程节点产生的 StreamEvent[] 事件流
   */
  async execute(task: RunArgs): Promise<StreamEvent[]> {
    const targetId = this.route(task)
    if (targetId === 'local') {
      throw new Error(
        '[MeshRouter] execute() called but route() returned local — no remote peer available',
      )
    }

    const peer = this.discovery.getPeer(targetId)
    if (!peer) {
      throw new Error(`[MeshRouter] unknown peer: ${targetId}`)
    }

    // 将 RunArgs 转换为 MeshTaskPayload
    const payload: MeshTaskPayload = {
      agentId: task.agentId,
      conversationId: task.conversationId,
      triggerMessageId: task.triggerMessageId,
      prompt: task.overridePrompt ?? '',
      parentRunId: task.parentRunId,
      overrideSystemPrompt: task.overrideSystemPrompt,
      overrideToolNames: task.overrideToolNames,
    }

    return this.client.invoke(targetId, payload)
  }
}
