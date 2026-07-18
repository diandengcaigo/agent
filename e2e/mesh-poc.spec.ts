/**
 * Mesh POC-1 E2E 测试
 *
 * 测试 mesh 网络的基础集成场景：
 *   1. POST /api/mesh/invoke → 验证返回 MeshWireEnvelope 格式
 *   2. 无签名请求 → 401
 *   3. GET /api/mesh/health → 200 + 返回体验证
 *   4. GET /api/mesh/peers → 返回已知节点列表
 *   5. 拓扑广播基本验证 — 健康检查与节点列表数据一致
 */
import { createHash } from 'node:crypto'
import { expect, test } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Helpers ────────────────────────────────────────────────

/**
 * 构建一个 MeshWireEnvelope 请求体。
 * 开发/测试环境下无私钥，用 SHA-256 hash 作为占位签名
 * （与服务端 verifyEd25519 的 fallback 逻辑对齐）。
 */
function buildEnvelope(overrides: Partial<{
  peerId: string
  payload: string
  signature: string
  publicKey: string
  timestamp: number
}> = {}) {
  const payload = overrides.payload ?? JSON.stringify({
    agentId: 'ag_e2e_mesh',
    conversationId: 'conv_e2e_mesh',
    triggerMessageId: 'msg_e2e_mesh',
    prompt: 'Hello from E2E mesh test',
  })

  const digest = createHash('sha256').update(payload).digest('base64')

  return {
    peerId: overrides.peerId ?? 'e2e-test-node',
    payload,
    signature: overrides.signature ?? digest,
    publicKey: overrides.publicKey ?? '',
    timestamp: overrides.timestamp ?? Date.now(),
  }
}

// ─── Tests ──────────────────────────────────────────────────

test.describe('Mesh POC E2E', () => {
  test('POST /api/mesh/invoke with valid envelope returns MeshResponseEnvelope', async ({ request }) => {
    const envelope = buildEnvelope()

    const response = await request.post(`${BASE}/api/mesh/invoke`, {
      data: envelope,
    })

    expect(response.status()).toBe(200)

    const body = await response.json()

    // 验证响应是 MeshResponseEnvelope 格式
    expect(body).toHaveProperty('peerId')
    expect(body).toHaveProperty('payload')
    expect(body).toHaveProperty('signature')
    expect(body).toHaveProperty('publicKey')
    expect(body).toHaveProperty('timestamp')

    expect(typeof body.peerId).toBe('string')
    expect(typeof body.payload).toBe('string')
    expect(typeof body.signature).toBe('string')
    expect(typeof body.publicKey).toBe('string')
    expect(typeof body.timestamp).toBe('number')

    // payload 应能解析为 StreamEvent[] 数组（即使是空数组或错误事件）
    const events = JSON.parse(body.payload)
    expect(Array.isArray(events)).toBe(true)
  })

  test('POST /api/mesh/invoke with missing fields returns 400', async ({ request }) => {
    const response = await request.post(`${BASE}/api/mesh/invoke`, {
      data: { peerId: 'test' }, // 缺失 payload, signature, publicKey, timestamp
    })

    expect(response.status()).toBe(400)
    const body = await response.json()
    expect(body).toHaveProperty('error')
  })

  test('POST /api/mesh/invoke with invalid signature returns 401', async ({ request }) => {
    const envelope = buildEnvelope({ signature: 'aW52YWxpZF9zaWduYXR1cmU=' }) // "invalid_signature"

    const response = await request.post(`${BASE}/api/mesh/invoke`, {
      data: envelope,
    })

    expect(response.status()).toBe(401)
    const body = await response.json()
    expect(body.error).toContain('Signature')
  })

  test('GET /api/mesh/health returns 200 and valid health payload', async ({ request }) => {
    const response = await request.get(`${BASE}/api/mesh/health`)
    expect(response.status()).toBe(200)

    const body = await response.json()
    expect(body).toHaveProperty('status')
    expect(body.status).toBe('ok')
    expect(body).toHaveProperty('uptime')
    expect(typeof body.uptime).toBe('number')
    expect(body.uptime).toBeGreaterThanOrEqual(0)
    expect(body).toHaveProperty('peers')
    expect(typeof body.peers).toBe('number')
    expect(body.peers).toBeGreaterThanOrEqual(0)
    expect(body).toHaveProperty('topologySize')
    expect(typeof body.topologySize).toBe('number')
    expect(body.topologySize).toBe(body.peers) // topologySize 应与 peers 计数一致
  })

  test('GET /api/mesh/peers returns peer list', async ({ request }) => {
    const response = await request.get(`${BASE}/api/mesh/peers`)
    expect(response.status()).toBe(200)

    const body = await response.json()
    expect(body).toHaveProperty('peers')
    expect(Array.isArray(body.peers)).toBe(true)

    // peers 数组中每个元素应为 MeshNodeInfo 结构
    for (const peer of body.peers) {
      expect(peer).toHaveProperty('nodeId')
      expect(typeof peer.nodeId).toBe('string')
      expect(peer).toHaveProperty('host')
      expect(typeof peer.host).toBe('string')
      expect(peer).toHaveProperty('port')
      expect(typeof peer.port).toBe('number')
      expect(peer).toHaveProperty('status')
      expect(typeof peer.status).toBe('string')
      expect(peer).toHaveProperty('lastSeen')
      expect(typeof peer.lastSeen).toBe('number')
    }
  })

  test('topology broadcast consistency: health and peers agree on topology', async ({ request }) => {
    // 验证 health 端点报告的 peers 计数与 peers 列表实际长度一致
    const healthResp = await request.get(`${BASE}/api/mesh/health`)
    expect(healthResp.status()).toBe(200)
    const health = await healthResp.json()

    const peersResp = await request.get(`${BASE}/api/mesh/peers`)
    expect(peersResp.status()).toBe(200)
    const peersData = await peersResp.json()

    // 两个端点计数一致
    expect(health.peers).toBe(peersData.peers.length)
    expect(health.topologySize).toBe(peersData.peers.length)

    // 连续两次 health 调用的 uptime 应递增（间隔至少 1ms）
    const healthResp2 = await request.get(`${BASE}/api/mesh/health`)
    const health2 = await healthResp2.json()
    expect(health2.uptime).toBeGreaterThanOrEqual(health.uptime)
  })
})
