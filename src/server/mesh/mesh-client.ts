/**
 * MeshClient — 远程 Mesh 节点调用客户端
 *
 * 封装向远程 mesh 节点发送请求：
 *  - invoke(peerId, taskPayload) → Promise<StreamEvent[]>
 *  - HTTP POST 到远程节点的 /api/mesh/invoke 端点
 *  - 30s 超时 + 3 次重试
 *  - 验证响应的 Ed25519 签名
 */

import type { StreamEvent } from '@/shared/types'

import { sign, verify } from './signer'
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
    const envelope = this.buildEnvelope(config.peerId, config.publicKey, payload)

    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.sendRequest(config.baseUrl, envelope, timeoutMs, config.publicKey)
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

  private buildEnvelope(
    peerId: string,
    publicKey: string,
    payload: MeshTaskPayload,
  ): MeshWireEnvelope {
    const payloadJson = JSON.stringify(payload)
    return sign({
      peerId,
      payload: payloadJson,
      signature: '',
      publicKey: '',
      timestamp: Date.now(),
    })
  }

  private async sendRequest(
    baseUrl: string,
    envelope: MeshWireEnvelope,
    timeoutMs: number,
    expectedPublicKey: string,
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
      const valid = verify(responseEnvelope, expectedPublicKey)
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

// ─── Helpers ───────────────────────────────────────────────
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export type { MeshNodeConfig, MeshTaskPayload, MeshWireEnvelope, MeshResponseEnvelope } from './mesh-types'
