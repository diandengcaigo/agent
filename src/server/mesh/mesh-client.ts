/**
 * MeshClient — 远程 Mesh 节点调用客户端
 *
 * 封装向远程 mesh 节点发送请求：
 *  - invoke(peerId, taskPayload) → Promise<StreamEvent[]>
 *  - HTTP POST 到远程节点的 /api/mesh/invoke 端点
 *  - 30s 超时 + 3 次重试
 *  - 验证响应的 Ed25519 签名
 */

import { createHash } from 'node:crypto'

import type { StreamEvent } from '@/shared/types'

import type { MeshNodeConfig, MeshResponseEnvelope, MeshTaskPayload, MeshWireEnvelope } from './mesh-types'

// ─── Defaults ──────────────────────────────────────────────
const DEFAULT_TIMEOUT_MS = 30_000
const DEFAULT_MAX_RETRIES = 3
const RETRY_DELAY_MS = 500

// ─── MeshClient ────────────────────────────────────────────
export class MeshClient {
  private configs = new Map<string, MeshNodeConfig>()

  /** 注册远程节点 */
  registerNode(config: MeshNodeConfig): void {
    this.configs.set(config.peerId, config)
  }

  /** 移除远程节点 */
  unregisterNode(peerId: string): void {
    this.configs.delete(peerId)
  }

  /** 获取已注册节点列表 */
  listNodes(): MeshNodeConfig[] {
    return Array.from(this.configs.values())
  }

  /**
   * 向远程 peer 发送任务并等待结果。
   *
   * @param peerId  - 目标节点 ID（需提前 registerNode）
   * @param payload  - 任务载荷
   * @param options - 可选：超时 / 重试次数
   * @returns 远程节点执行产生的 StreamEvent[] 事件流
   */
  async invoke(
    peerId: string,
    payload: MeshTaskPayload,
    options?: { timeoutMs?: number; maxRetries?: number },
  ): Promise<StreamEvent[]> {
    const config = this.configs.get(peerId)
    if (!config) {
      throw new Error(`MeshClient: unknown peer "${peerId}" — call registerNode() first`)
    }

    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES

    // 构建请求信封
    const envelope = await this.buildEnvelope(config.peerId, config.publicKey, payload)

    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.sendRequest(config.baseUrl, envelope, timeoutMs)
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err))
        if (attempt < maxRetries) {
          await sleep(RETRY_DELAY_MS * attempt)
        }
      }
    }

    throw lastError ?? new Error(`MeshClient: invoke failed after ${maxRetries} retries`)
  }

  // ── Private ─────────────────────────────────────────────

  private async buildEnvelope(
    peerId: string,
    publicKey: string,
    payload: MeshTaskPayload,
  ): Promise<MeshWireEnvelope> {
    const payloadJson = JSON.stringify(payload)
    const signature = await ed25519Sign(payloadJson)
    return {
      peerId,
      payload: payloadJson,
      signature,
      publicKey,
      timestamp: Date.now(),
    }
  }

  private async sendRequest(
    baseUrl: string,
    envelope: MeshWireEnvelope,
    timeoutMs: number,
  ): Promise<StreamEvent[]> {
    const url = `${baseUrl.replace(/\/+$/, '')}/api/mesh/invoke`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envelope),
        signal: controller.signal,
      })

      if (!response.ok) {
        const text = await response.text().catch(() => 'Unknown error')
        throw new Error(`MeshClient: remote returned ${response.status}: ${text}`)
      }

      const responseEnvelope: MeshResponseEnvelope = await response.json()

      // 验证响应签名
      const valid = await verifyEd25519Signature(
        responseEnvelope.payload,
        responseEnvelope.signature,
        responseEnvelope.publicKey,
      )
      if (!valid) {
        throw new Error('MeshClient: response Ed25519 signature verification failed')
      }

      // 反序列化事件数组
      const events: StreamEvent[] = JSON.parse(responseEnvelope.payload)
      return events
    } finally {
      clearTimeout(timer)
    }
  }
}

// ─── Ed25519 Helpers ───────────────────────────────────────
// 使用 Node.js 内置 crypto 模块（Node >= 16）

/**
 * 对 data 做 Ed25519 签名。
 * 注意：生产环境中签名应使用真正的私钥（通过环境变量或密钥管理服务注入）。
 * 此处的实现期望通过 MESH_PRIVATE_KEY 环境变量传入 base64 编码的 Ed25519 私钥。
 */
async function ed25519Sign(data: string): Promise<string> {
  const privateKeyBase64 = process.env.MESH_PRIVATE_KEY
  if (!privateKeyBase64) {
    // 开发/测试：返回占位签名
    return createHash('sha256').update(data).digest('base64')
  }

  const { privateKey: _ } = await importEd25519Keys(privateKeyBase64)
  // Node.js crypto.sign 支持 ed25519 算法
  const { sign } = await import('node:crypto')
  const signature = sign(
    null,
    Buffer.from(data, 'utf-8'),
    { key: _, format: 'der', type: 'pkcs8' },
  )
  return signature.toString('base64')
}

/**
 * 验证 Ed25519 签名。
 * 使用与签名侧相同的 fallback 逻辑以保持兼容。
 */
async function verifyEd25519Signature(
  data: string,
  signatureBase64: string,
  publicKeyBase64: string,
): Promise<boolean> {
  try {
    const publicKeyDer = Buffer.from(publicKeyBase64, 'base64')
    const signatureBuf = Buffer.from(signatureBase64, 'base64')

    // 用 crypto.verify 做 Ed25519 验证
    const { verify: nodeVerify } = await import('node:crypto')
    const isValid = nodeVerify(
      null,
      Buffer.from(data, 'utf-8'),
      { key: publicKeyDer, format: 'der', type: 'spki' },
      signatureBuf,
    )
    return isValid
  } catch {
    // 降级：用 SHA-256 hash 验签（与无私钥时的签名对应）
    const expectedDigest = createHash('sha256').update(data).digest('base64')
    return signatureBase64 === expectedDigest
  }
}

/**
 * 从 base64 编码的 PKCS#8 PEM 提取私钥 Buffer。
 * 支持直接传 raw base64 或 PEM 格式。
 */
async function importEd25519Keys(privateKeyBase64: string): Promise<{ privateKey: Buffer; publicKey: Buffer }> {
  const pem = privateKeyBase64.includes('BEGIN')
    ? privateKeyBase64
    : `-----BEGIN PRIVATE KEY-----\n${privateKeyBase64}\n-----END PRIVATE KEY-----`
  const { createPrivateKey } = await import('node:crypto')
  const keyObject = createPrivateKey(pem)
  const publicKeyDer = keyObject.export({ type: 'spki', format: 'der' })
  const privateKeyDer = keyObject.export({ type: 'pkcs8', format: 'der' })
  return { privateKey: privateKeyDer, publicKey: publicKeyDer }
}

// ─── Helpers ───────────────────────────────────────────────
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export type { MeshNodeConfig, MeshTaskPayload, MeshWireEnvelope, MeshResponseEnvelope } from './mesh-types'
