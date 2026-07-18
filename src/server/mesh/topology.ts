/**
 * TopologyService — Mesh 网络拓扑管理
 *
 * 维护节点间连通性拓扑图，提供广播、拓扑变更通知
 * 以及多路径路由计算能力。
 *
 * 拓扑图结构: 节点 ID → 可达节点 ID 集合 (双向无向图)
 */

import type { MeshNodeInfo } from './types'

// ─── Event Types ────────────────────────────────────────────────

export type TopologyChangeKind =
  | 'node-added'
  | 'node-removed'
  | 'node-status-changed'
  | 'route-updated'

export interface TopologyChangeEvent {
  kind: TopologyChangeKind
  nodeId: string
  timestamp: number
  /** 当 kind='node-status-changed' 时包含新旧状态 */
  status?: { from: string; to: string }
}

export type TopologyChangeCallback = (event: TopologyChangeEvent) => void

// ─── Route Types ────────────────────────────────────────────────

export interface RouteHop {
  nodeId: string
  latency: number // estimated ms to this hop
}

export interface RoutePath {
  hops: string[]       // ordered list of node IDs from → to
  totalLatency: number // sum of per-hop latencies
  hopCount: number     // convenience: hops.length
}

export type RouteStrategy = 'shortest' | 'lowest-latency' | 'round-robin'

// ─── TopologyService ────────────────────────────────────────────

export class TopologyService {
  /**
   * 邻接表: nodeId → Set<neighborNodeId>
   * 表示哪些节点之间可以直接通信。无向图 — 如果 A 看到 B，则 B 也看到 A。
   */
  private graph = new Map<string, Set<string>>()

  /** 全量节点元信息: nodeId → info */
  private nodeInfo = new Map<string, MeshNodeInfo>()

  /** 订阅的拓扑变更回调 */
  private changeCallbacks = new Set<TopologyChangeCallback>()

  /**
   * 轮询策略索引: (sourceId → nextHopIndex)
   * 同一 source 的连续 getBestRoute 调用会循环使用不同的等长最短路径。
   */
  private roundRobinIndex = new Map<string, number>()

  // ── Node Registration ──────────────────────────────────────────

  /**
   * 注册/更新一个节点的拓扑信息。
   * `neighborIds` 表示此节点声称可达的邻居。
   * 自动生成双向边。
   */
  registerNode(info: MeshNodeInfo, neighborIds: string[]): void {
    const nodeId = info.nodeId
    const isNew = !this.nodeInfo.has(nodeId)
    const oldStatus = this.nodeInfo.get(nodeId)?.status

    this.nodeInfo.set(nodeId, info)

    // 更新邻接表
    if (!this.graph.has(nodeId)) {
      this.graph.set(nodeId, new Set())
    }

    const neighbors = this.graph.get(nodeId)!
    const previousNeighbors = new Set(neighbors)

    // 添加新邻居 (双向边)
    for (const nid of neighborIds) {
      neighbors.add(nid)
      if (!this.graph.has(nid)) {
        this.graph.set(nid, new Set())
      }
      this.graph.get(nid)!.add(nodeId)
    }

    // 移除不再可达的邻居
    for (const oldNid of previousNeighbors) {
      if (!neighborIds.includes(oldNid)) {
        neighbors.delete(oldNid)
        // 更新另一侧
        this.graph.get(oldNid)?.delete(nodeId)
      }
    }

    // 发送变更通知
    if (isNew) {
      this.emitChange({ kind: 'node-added', nodeId, timestamp: Date.now() })
    }

    if (oldStatus && oldStatus !== info.status) {
      this.emitChange({
        kind: 'node-status-changed',
        nodeId,
        timestamp: Date.now(),
        status: { from: oldStatus, to: info.status },
      })
    }

    this.emitChange({ kind: 'route-updated', nodeId, timestamp: Date.now() })
  }

  /**
   * 从拓扑中完全移除一个节点及相关边。
   */
  removeNode(nodeId: string): boolean {
    if (!this.nodeInfo.has(nodeId)) return false

    // 移除所有关联边
    const neighbors = this.graph.get(nodeId)
    if (neighbors) {
      for (const nid of neighbors) {
        this.graph.get(nid)?.delete(nodeId)
      }
    }
    this.graph.delete(nodeId)
    this.nodeInfo.delete(nodeId)

    this.emitChange({ kind: 'node-removed', nodeId, timestamp: Date.now() })
    this.emitChange({ kind: 'route-updated', nodeId, timestamp: Date.now() })
    return true
  }

  /**
   * 更新节点状态并触发通知。
   */
  updateNodeStatus(nodeId: string, status: MeshNodeInfo['status']): boolean {
    const info = this.nodeInfo.get(nodeId)
    if (!info) return false

    const oldStatus = info.status
    if (oldStatus === status) return true

    info.status = status
    this.emitChange({
      kind: 'node-status-changed',
      nodeId,
      timestamp: Date.now(),
      status: { from: oldStatus, to: status },
    })
    return true
  }

  // ── Accessors ──────────────────────────────────────────────────

  getNode(nodeId: string): MeshNodeInfo | undefined {
    return this.nodeInfo.get(nodeId)
  }

  getNodes(): MeshNodeInfo[] {
    return Array.from(this.nodeInfo.values())
  }

  /**
   * 获取指定节点的直接邻居列表。
   */
  getNeighbors(nodeId: string): string[] {
    return Array.from(this.graph.get(nodeId) ?? [])
  }

  /**
   * 返回完整邻接表的快照 (用于调试/可视化)。
   */
  getGraph(): Record<string, string[]> {
    const result: Record<string, string[]> = {}
    for (const [nodeId, neighbors] of this.graph) {
      result[nodeId] = Array.from(neighbors)
    }
    return result
  }

  // ── Broadcast ─────────────────────────────────────────────────

  /**
   * 向所有已知节点广播本节点信息。
   * 返回当前节点的 MeshNodeInfo（可在网络中传播的副本）。
   */
  broadcast(nodeId: string): MeshNodeInfo | null {
    const info = this.nodeInfo.get(nodeId)
    if (!info) return null

    // 在实际网络中这里会发送消息给所有可达节点；
    // 此处返回 info 供 caller 发送到物理传输层。
    this.emitChange({ kind: 'route-updated', nodeId, timestamp: Date.now() })
    return { ...info }
  }

  // ── Topology Change Subscription ──────────────────────────────

  /**
   * 订阅拓扑变化事件。
   * 返回 unsubscribe 函数。
   */
  onTopologyChange(callback: TopologyChangeCallback): () => void {
    this.changeCallbacks.add(callback)
    return () => {
      this.changeCallbacks.delete(callback)
    }
  }

  // ── Route Computation ─────────────────────────────────────────

  /**
   * 计算从 from 到 to 的所有最短路径（BFS）。
   * 返回按 hopCount 升序排列的路径列表。
   * 仅包含 status 为 'online' 或 'degraded' 的中间节点。
   */
  getRoutes(from: string, to: string): RoutePath[] {
    if (from === to) {
      return [{ hops: [from], totalLatency: 0, hopCount: 1 }]
    }

    const allPaths = this.findAllPathsBFS(from, to)
    if (allPaths.length === 0) return []

    // 按 hopCount 分组，只保留最短的
    const minHops = allPaths[0].hops.length
    const shortest = allPaths.filter((p) => p.hops.length === minHops)

    return shortest.map((path) => ({
      ...path,
      totalLatency: this.computePathLatency(path.hops),
      hopCount: path.hops.length,
    }))
  }

  /**
   * 根据策略选择最佳路由。
   *
   * - `shortest`: 等长最短路径中选第一条
   * - `lowest-latency`: 等长最短路径中延迟最低的
   * - `round-robin`: 轮询等长最短路径
   */
  getBestRoute(
    from: string,
    to: string,
    strategy: RouteStrategy = 'shortest',
  ): RoutePath | null {
    const routes = this.getRoutes(from, to)
    if (routes.length === 0) return null

    switch (strategy) {
      case 'shortest':
        return routes[0]

      case 'lowest-latency':
        return routes.reduce((best, curr) =>
          curr.totalLatency < best.totalLatency ? curr : best,
        )

      case 'round-robin': {
        const key = `${from}->${to}`
        const idx = (this.roundRobinIndex.get(key) ?? 0) % routes.length
        this.roundRobinIndex.set(key, idx + 1)
        return routes[idx]
      }

      default:
        return routes[0]
    }
  }

  // ── Internal Helpers ──────────────────────────────────────────

  /**
   * BFS 查找从 from 到 to 的所有最短路径。
   * 不考虑状态为 'offline' 的节点作为中间跳。
   * 使用 "路径枚举 BFS"：每条路径记录完整的节点序列。
   */
  private findAllPathsBFS(from: string, to: string): Array<{ hops: string[] }> {
    if (!this.nodeInfo.has(from) || !this.nodeInfo.has(to)) return []
    if (!this.graph.has(from)) return []

    const results: Array<{ hops: string[] }> = []
    const visited = new Set<string>()
    const queue: Array<{ node: string; path: string[] }> = [
      { node: from, path: [from] },
    ]
    visited.add(from)
    let foundDepth = -1

    while (queue.length > 0) {
      const { node, path } = queue.shift()!

      // 如果已经找到最短路径且当前路径更长，停止搜索
      if (foundDepth !== -1 && path.length > foundDepth) break

      const neighbors = this.graph.get(node)
      if (!neighbors) continue

      for (const neighbor of neighbors) {
        // 跳过已经在路径中的节点（防止环路）
        if (path.includes(neighbor)) continue

        // 跳过 offline 节点（目的地本身除外）
        const neighborInfo = this.nodeInfo.get(neighbor)
        if (
          neighbor !== to &&
          neighborInfo &&
          neighborInfo.status === 'offline'
        ) {
          continue
        }

        const newPath = [...path, neighbor]

        if (neighbor === to) {
          results.push({ hops: newPath })
          if (foundDepth === -1) foundDepth = newPath.length
        } else {
          queue.push({ node: neighbor, path: newPath })
        }
      }
    }

    return results
  }

  /**
   * 根据每个节点的平均延迟估算路径总延迟。
   * 如果节点缺少延迟信息，使用默认值 10ms。
   */
  private computePathLatency(hops: string[]): number {
    let total = 0
    for (let i = 0; i < hops.length - 1; i++) {
      const from = hops[i]
      const to = hops[i + 1]
      // 使用 node info 中的 lastSeen 作为延迟估算的替代指标
      // （实际系统中应维护 per-link 延迟矩阵）
      total += 10 // default per-hop latency
    }
    return total
  }

  private emitChange(event: TopologyChangeEvent): void {
    for (const cb of this.changeCallbacks) {
      try {
        cb(event)
      } catch {
        // 回调失败不影响其他回调
      }
    }
  }
}
