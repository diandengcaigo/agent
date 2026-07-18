/**
 * GET /api/mesh/peers
 *
 * 返回当前 Mesh 网络已知节点列表。
 */

import { NextResponse } from 'next/server'

import { getPeers } from '@/server/mesh/mesh-state'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<NextResponse> {
  const peers = getPeers()
  return NextResponse.json({ peers })
}
