/**
 * MeshRouter — Mesh 路由中间件
 *
 * 在 AgentRunner 中拦截任务并决定本地/远程执行：
 *  - route(task)     — 根据可用 peer 的能力决定本地或远程
 *  - canHandle(task) — 包装 route，返回 boolean
 *  - execute(task)   — 远程执行（调用 MeshClient.invoke）
 *
 * 增强:
 *  - 多跳路由支持 (不只是直连)
 *  - 路由策略: 最短路径 / 最低延迟 / 轮询
 *  - 降级: 当远程节点不可用时 fallback 到本地
 *
 * 由 MESH_ENABLED env var 控制开关，默认关闭。
 */

import type { StreamEvent } from '@/shared/types'

import type { RunArgs } from '../agent-runner-types'
import type { MeshClient } from './mesh-client'
import type { MeshDiscoveryService } from './discovery'
import type { MeshTaskPayload } from './mesh-types'
import type { RoutePath, RouteStrategy, TopologyService } from './topology'
import type { MeshNodeInfo } from './types'

// ─── Router Interface ──────────────────────────────────────

export interface MeshRouterOptions {
  client: MeshClient
  discovery: MeshDiscoveryService
  /** 可选的拓扑服务（启用多跳路由时需要） */
  topology?: TopologyService
  /** 本机节点 ID（多跳路由需要知道 source） */
  localNodeId?: string
  /** 路由策略，默认 'shortest' */
  strategy?: RouteStrategy
}

// ─── Route Result ──────────────────────────────────────────

export type RouteResult =
  | { kind: 'local' }
  | { kind: 'remote'; nodeId: string; path: RoutePath | null }

// ─── MeshRouter 类 ─────────────────────────────────────────

export class MeshRouter {
  private client: MeshClient
  private discovery: MeshDiscoveryService
  private topology: TopologyService | undefined
  private localNodeId: string | undefined
  private strategy: RouteStrategy

  constructor(options: MeshRouterOptions) {
    this.client = options.client
    this.discovery = options.discovery
    this.topology = options.topology
    this.localNodeId = options.localNodeId
    this.strategy = options.strategy ?? 'shortest'
  }

  // ── Configuration ──────────────────────────────────────────

  /** 设置路由策略 */
  setStrategy(strategy: RouteStrategy): void {
    this.strategy = strategy
  }

  /** 获取当前路由策略 */
  getStrategy(): RouteStrategy {
    return this.strategy
  }

  /** 设置本机节点 ID */
  setLocalNodeId(nodeId: string): void {
    this.localNodeId = nodeId
  }

  /** 关联拓扑服务 */
  attachTopology(topology: TopologyService): void {
    this.topology = topology
  }

  // ── Routing ────────────────────────────────────────────────

  /**
   * 判断任务应本地执行还是路由到远程 peer。
   *
   * 路由策略:
   *  1. 无可用 peer → `'local'`
   *  2. 有 online peer → 使用路由策略选择目标
   *  3. 有 degraded peer → 仍可用，但优先级低于 online
   *  4. 默认 → `'local'`
   *
   * 如果启用了 TopologyService 且配置了 localNodeId，
   * 则支持多跳路由（不限于直连 peer）。
   */
  route(_task: RunArgs): 'local' | string {
    void _task

    // 1) 优先检查直连的 online peer
    const peers = this.discovery.getPeers()
    const onlinePeers = peers.filter((p) => p.status === 'online')
    const degradedPeers = peers.filter((p) => p.status === 'degraded')

    // 2) 如果启用了拓扑服务，尝试多跳路由
    if (this.topology && this.localNodeId && onlinePeers.length === 0) {
      const route = this.findMultiHopRoute()
      if (route) return route
    }

    // 3) 使用路由策略选择直连 peer
    const candidate = this.pickBestPeer(onlinePeers, degradedPeers)
    if (candidate) return candidate

    return 'local'
  }

  /**
   * 详细路由结果（包含路径信息）
   */
  routeDetailed(task: RunArgs): RouteResult {
    const peers = this.discovery.getPeers()
    const onlinePeers = peers.filter((p) => p.status === 'online')

    // 多跳路由
    if (this.topology && this.localNodeId && onlinePeers.length === 0) {
      const degradedPeers = peers.filter((p) => p.status === 'degraded')
      const candidate = this.pickBestPeer(onlinePeers, degradedPeers)
      if (candidate) {
        // Check path
        return {
          kind: 'remote',
          nodeId: candidate,
          path: this.topology?.getBestRoute(this.localNodeId, candidate, this.strategy) ?? null,
        }
      }

      // Try multi-hop via any non-offline node
      const allNodeIds = this.topology.getNodes()
        .filter((n) => n.status !== 'offline')
        .map((n) => n.nodeId)

      for (const targetId of allNodeIds) {
        if (targetId === this.localNodeId) continue
        const routes = this.topology.getRoutes(this.localNodeId, targetId)
        if (routes.length > 0) {
          return { kind: 'remote', nodeId: targetId, path: routes[0] }
        }
      }
    }

    // 直连
    const degradedPeers = peers.filter((p) => p.status === 'degraded')
    const candidate = this.pickBestPeer(onlinePeers, degradedPeers)
    if (candidate) {
      return {
        kind: 'remote',
        nodeId: candidate,
        path: null, // direct connection
      }
    }

    return { kind: 'local' }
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
    let targetId = this.route(task)

    // Fallback: 如果 route 返回 local，检查是否有 degraded peer 可选
    if (targetId === 'local') {
      const fallbackPeers = this.discovery
        .getPeers()
        .filter((p) => p.status === 'degraded')
      if (fallbackPeers.length > 0) {
        targetId = fallbackPeers[0].nodeId
      }
    }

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

  // ── Private ────────────────────────────────────────────────

  /**
   * 尝试通过拓扑服务查找可达的多跳路由目标。
   * 仅在直连 peer 不可用时尝试。
   */
  private findMultiHopRoute(): string | null {
    if (!this.topology || !this.localNodeId) return null

    const onlineIds = this.discovery
      .getPeers()
      .filter((p) => p.status === 'online')
      .map((p) => p.nodeId)

    // 如果已经知道直连在线节点，不需要多跳
    if (onlineIds.length > 0) return null

    // 遍历拓扑中所有节点，找最短路径可达的
    const allNodes = this.topology.getNodes()
    let best: RoutePath | null = null

    for (const node of allNodes) {
      if (node.nodeId === this.localNodeId) continue
      if (node.status === 'offline') continue

      const routes = this.topology.getRoutes(this.localNodeId, node.nodeId)
      if (routes.length === 0) continue

      if (!best || routes[0].hopCount < best.hopCount) {
        best = routes[0]
      }
    }

    return best ? best.hops[best.hops.length - 1] : null
  }

  /**
   * 从候选 peer 列表中选择最佳目标。
   * 优先考虑 online peer；仅当无 online peer 时才用 degraded peer。
   */
  private pickBestPeer(
    onlinePeers: MeshNodeInfo[],
    degradedPeers: MeshNodeInfo[],
  ): string | null {
    if (onlinePeers.length > 0) {
      return this.selectByStrategy(onlinePeers)
    }

    if (degradedPeers.length > 0) {
      return this.selectByStrategy(degradedPeers)
    }

    return null
  }

  /**
   * 根据路由策略从候选列表中选一个 peer。
   */
  private selectByStrategy(
    candidates: { nodeId: string; host: string; port: number }[],
  ): string {
    if (candidates.length === 0) return null!

    if (candidates.length === 1) return candidates[0].nodeId

    switch (this.strategy) {
      case 'lowest-latency': {
        let best = candidates[0].nodeId
        let bestLatency = this.discovery.getPeerLatency(candidates[0].nodeId) ?? Infinity
        for (let i = 1; i < candidates.length; i++) {
          const lat = this.discovery.getPeerLatency(candidates[i].nodeId) ?? Infinity
          if (lat < bestLatency) {
            bestLatency = lat
            best = candidates[i].nodeId
          }
        }
        return best
      }

      case 'round-robin': {
        // 简单的轮询：用 nodeId 排序后取模
        const sorted = [...candidates].sort((a, b) => a.nodeId.localeCompare(b.nodeId))
        // 使用时间戳作为简易轮询种子
        const index = Math.floor(Date.now() / this.heartbeatIntervalMs) % sorted.length
        return sorted[index].nodeId
      }

      case 'shortest':
      default:
        // 最短路径：选第一个（直连情况都是 1 hop）
        return candidates[0].nodeId
    }
  }

  /** Convenience accessor for the heartbeat interval (used by round-robin) */
  private get heartbeatIntervalMs(): number {
    // Default 30s if we can't extract from discovery
    return 30_000
  }
}

// Re-export RouteStrategy for consumers
export type { RouteStrategy }
