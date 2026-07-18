/**
 * GET /api/mesh/health
 *
 * Mesh 网络健康检查端点。
 * 返回当前节点状态、运行时间、已知 peer 数量及拓扑大小。
 */

import { NextResponse } from 'next/server'

import { getPeers, getUptimeMs, getTopologySize } from '@/server/mesh/mesh-state'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({
    status: 'ok',
    uptime: getUptimeMs(),
    peers: getPeers().length,
    topologySize: getTopologySize(),
  })
}
