import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { MeshNodeConfig, MeshNodeInfo, MeshNodeStatus } from './types'

// ── Service ─────────────────────────────────────────────────────────

type PeerDiscoveredHandler = (peer: MeshNodeInfo) => void
type PeerLostHandler = (nodeId: string) => void

export class MeshDiscoveryService {
  private peers = new Map<string, MeshNodeInfo>()
  private configs: MeshNodeConfig[] = []
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private readonly heartbeatIntervalMs: number
  private configPath: string | undefined

  private discoveredHandlers = new Set<PeerDiscoveredHandler>()
  private lostHandlers = new Set<PeerLostHandler>()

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

    // Begin periodic heartbeat
    this.heartbeatTimer = setInterval(() => {
      this.runHeartbeat()
    }, this.heartbeatIntervalMs)
  }

  stop(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    this.peers.clear()
  }

  // ── Accessors ───────────────────────────────────────────────────

  getPeers(): MeshNodeInfo[] {
    return Array.from(this.peers.values())
  }

  getPeer(nodeId: string): MeshNodeInfo | undefined {
    return this.peers.get(nodeId)
  }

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

    for (const [nodeId, peer] of this.peers) {
      if (now - peer.lastSeen > staleThreshold) {
        peer.status = 'unreachable'
        for (const handler of this.lostHandlers) {
          handler(nodeId)
        }
      }
    }
  }
}
