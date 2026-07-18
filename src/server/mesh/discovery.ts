import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { MeshNodeConfig, MeshNodeInfo, MeshNodeStatus } from './types'

// ── Constants ──────────────────────────────────────────────────────

/** 健康检查超时 (ms) */
const HEALTH_CHECK_TIMEOUT_MS = 5_000

/**
 * 连续健康检查失败多少次后标记为 degraded
 * (心跳机制仍按 heartbeatIntervalMs × 3 标记 unreachable)
 */
const DEGRADED_THRESHOLD = 2

/**
 * 节点被标记为 unreachable 之后，超过此阈值则自动移除。
 * 单位: ms，默认 heartbeatIntervalMs × 6
 */
const REMOVAL_THRESHOLD_MULTIPLIER = 6

// ── Event Types ────────────────────────────────────────────────────

type PeerDiscoveredHandler = (peer: MeshNodeInfo) => void
type PeerLostHandler = (nodeId: string) => void
type PeerDegradedHandler = (nodeId: string) => void
type PeerRestoredHandler = (nodeId: string) => void

// ── Service ────────────────────────────────────────────────────────

export class MeshDiscoveryService {
  private peers = new Map<string, MeshNodeInfo>()
  private configs: MeshNodeConfig[] = []
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private healthCheckTimer: ReturnType<typeof setInterval> | null = null
  private readonly heartbeatIntervalMs: number
  private configPath: string | undefined

  /**
   * 连续健康检查失败计数器 (peerId → consecutive failures)
   * 达到 DEGRADED_THRESHOLD 后标记为 degraded
   */
  private healthFailures = new Map<string, number>()

  /**
   * 延迟记录 (peerId → latest measured latency in ms)
   */
  private latencyMap = new Map<string, number>()

  private discoveredHandlers = new Set<PeerDiscoveredHandler>()
  private lostHandlers = new Set<PeerLostHandler>()
  private degradedHandlers = new Set<PeerDegradedHandler>()
  private restoredHandlers = new Set<PeerRestoredHandler>()

  constructor(options?: {
    configs?: MeshNodeConfig[]
    configPath?: string
    heartbeatIntervalMs?: number
  }) {
    this.configPath = options?.configPath
    this.heartbeatIntervalMs = options?.heartbeatIntervalMs ?? 30_000

    if (options?.configs) {
      this.configs = options.configs
    } else {
      this.loadConfig()
    }
  }

  // ── Lifecycle ───────────────────────────────────────────────────

  start(): void {
    // Seed known peers from config
    for (const cfg of this.configs) {
      this.addPeer(cfg, 'online')
    }

    // Begin periodic heartbeat (marks stale peers as unreachable)
    this.heartbeatTimer = setInterval(() => {
      this.runHeartbeat()
    }, this.heartbeatIntervalMs)

    // Begin health check pings (every 30s)
    this.healthCheckTimer = setInterval(() => {
      this.runHealthCheck()
    }, Math.max(this.heartbeatIntervalMs, 30_000))
  }

  stop(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    if (this.healthCheckTimer !== null) {
      clearInterval(this.healthCheckTimer)
      this.healthCheckTimer = null
    }
    this.peers.clear()
    this.healthFailures.clear()
    this.latencyMap.clear()
  }

  // ── Accessors ───────────────────────────────────────────────────

  getPeers(): MeshNodeInfo[] {
    return Array.from(this.peers.values())
  }

  getPeer(nodeId: string): MeshNodeInfo | undefined {
    return this.peers.get(nodeId)
  }

  /**
   * 获取指定 peer 的最近测量延迟。
   * 如果尚未测量过返回 undefined。
   */
  getPeerLatency(nodeId: string): number | undefined {
    return this.latencyMap.get(nodeId)
  }

  /**
   * 手动记录一次 ping 结果 (可用于单元测试注入)。
   */
  recordPingResult(nodeId: string, success: boolean, latencyMs?: number): void {
    const peer = this.peers.get(nodeId)
    if (!peer) return

    if (success) {
      // 重置失败计数，标记为 online
      this.healthFailures.delete(nodeId)
      const wasDegraded = peer.status === 'degraded'
      peer.status = 'online'
      peer.lastSeen = Date.now()
      if (latencyMs !== undefined) {
        this.latencyMap.set(nodeId, latencyMs)
      }
      if (wasDegraded) {
        for (const handler of this.restoredHandlers) {
          handler(nodeId)
        }
      }
    } else {
      const failures = (this.healthFailures.get(nodeId) ?? 0) + 1
      this.healthFailures.set(nodeId, failures)
      if (failures >= DEGRADED_THRESHOLD && peer.status === 'online') {
        peer.status = 'degraded'
        for (const handler of this.degradedHandlers) {
          handler(nodeId)
        }
      }
    }
  }

  // ── Event Subscriptions ─────────────────────────────────────────

  /**
   * Register a callback invoked when a new peer is discovered.
   * Returns an unsubscribe function.
   */
  onPeerDiscovered(handler: PeerDiscoveredHandler): () => void {
    this.discoveredHandlers.add(handler)
    return () => {
      this.discoveredHandlers.delete(handler)
    }
  }

  /**
   * Register a callback invoked when a peer is lost (stale heartbeat).
   * Returns an unsubscribe function.
   */
  onPeerLost(handler: PeerLostHandler): () => void {
    this.lostHandlers.add(handler)
    return () => {
      this.lostHandlers.delete(handler)
    }
  }

  /**
   * Register a callback invoked when a peer transitions to 'degraded'.
   * Returns an unsubscribe function.
   */
  onPeerDegraded(handler: PeerDegradedHandler): () => void {
    this.degradedHandlers.add(handler)
    return () => {
      this.degradedHandlers.delete(handler)
    }
  }

  /**
   * Register a callback invoked when a peer recovers from 'degraded' back to 'online'.
   * Returns an unsubscribe function.
   */
  onPeerRestored(handler: PeerRestoredHandler): () => void {
    this.restoredHandlers.add(handler)
    return () => {
      this.restoredHandlers.delete(handler)
    }
  }

  // ── Internal ────────────────────────────────────────────────────

  private loadConfig(): void {
    // 1) Try environment variable MESH_PEERS (JSON-encoded array)
    const envRaw = process.env.MESH_PEERS
    if (envRaw) {
      try {
        this.configs = JSON.parse(envRaw) as MeshNodeConfig[]
        return
      } catch {
        // fall through to config file
      }
    }

    // 2) Try config file (config.json in the mesh directory)
    try {
      const configFile =
        this.configPath ?? join(__dirname, 'config.json')
      const raw = readFileSync(configFile, 'utf-8')
      this.configs = JSON.parse(raw) as MeshNodeConfig[]
    } catch {
      this.configs = []
    }
  }

  private addPeer(cfg: MeshNodeConfig, status: MeshNodeStatus): void {
    const existing = this.peers.get(cfg.id)
    if (existing) {
      existing.lastSeen = Date.now()
      existing.status = status
      return
    }

    const info: MeshNodeInfo = {
      nodeId: cfg.id,
      host: cfg.host,
      port: cfg.port,
      capabilities: [],
      status,
      lastSeen: Date.now(),
    }
    this.peers.set(cfg.id, info)

    for (const handler of this.discoveredHandlers) {
      handler(info)
    }
  }

  private runHeartbeat(): void {
    const now = Date.now()
    const staleThreshold = this.heartbeatIntervalMs * 3
    const removalThreshold = this.heartbeatIntervalMs * REMOVAL_THRESHOLD_MULTIPLIER

    const toRemove: string[] = []

    for (const [nodeId, peer] of this.peers) {
      if (now - peer.lastSeen > staleThreshold) {
        if (peer.status !== 'unreachable' && peer.status !== 'offline') {
          peer.status = 'unreachable'
          for (const handler of this.lostHandlers) {
            handler(nodeId)
          }
        }

        // Auto-remove if unreachable for too long
        if (now - peer.lastSeen > removalThreshold) {
          toRemove.push(nodeId)
        }
      }
    }

    // Remove stale nodes
    for (const nodeId of toRemove) {
      this.peers.delete(nodeId)
      this.healthFailures.delete(nodeId)
      this.latencyMap.delete(nodeId)
    }
  }

  /**
   * 健康检查：向所有 online/degraded 节点发送 HTTP ping。
   * 如果节点无法响应，标记为 degraded 最终到 unreachable。
   */
  private runHealthCheck(): void {
    for (const [nodeId, peer] of this.peers) {
      if (peer.status === 'offline' || peer.status === 'unreachable') continue

      const url = `http://${peer.host}:${peer.port}/api/health`

      const start = Date.now()
      this.pingNode(nodeId, url, start)
    }
  }

  /**
   * 向单个节点发送健康检查请求。
   * 使用 AbortController 实现超时。
   */
  private async pingNode(
    nodeId: string,
    url: string,
    startTime: number,
  ): Promise<void> {
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS)

      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
      })
      clearTimeout(timer)

      const latency = Date.now() - startTime
      const success = response.ok

      this.recordPingResult(nodeId, success, latency)
    } catch {
      // Network error or timeout
      this.recordPingResult(nodeId, false)
    }
  }
}
