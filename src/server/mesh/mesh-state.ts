/**
 * MeshState — 全局 Mesh 网络状态单例
 *
 * 提供 health / peers / topology 等只读信息，
 * 供 /api/mesh/health 和 /api/mesh/peers 端点消费。
 */

import { MeshDiscoveryService } from './discovery'
import type { MeshNodeInfo } from './types'

// ── Singleton ───────────────────────────────────────────────

const START_TIME = Date.now()

let instance: MeshDiscoveryService | null = null

/**
 * 获取（或惰性初始化）全局 MeshDiscoveryService 实例。
 */
function getDiscovery(): MeshDiscoveryService {
  if (!instance) {
    instance = new MeshDiscoveryService()
    instance.start()
  }
  return instance
}

/**
 * 强制重新初始化（测试环境用）。
 */
export function resetMeshState(): void {
  if (instance) {
    instance.stop()
    instance = null
  }
}

// ── Public Accessors ───────────────────────────────────────

/** 当前在线 / 已知 peer 列表 */
export function getPeers(): MeshNodeInfo[] {
  return getDiscovery().getPeers()
}

/** 节点自启动以来的运行毫秒数 */
export function getUptimeMs(): number {
  return Date.now() - START_TIME
}

/** 拓扑中已知节点数量 */
export function getTopologySize(): number {
  return getDiscovery().getPeers().length
}
