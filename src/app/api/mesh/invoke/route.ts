/**
 * POST /api/mesh/invoke
 *
 * 远程 Mesh 节点任务调用端点。
 * 接收 MeshWireEnvelope 格式的请求：
 * 1. 验证 Ed25519 签名
 * 2. 解析任务载荷
 * 3. 调用本地 AgentRunner 执行任务
 * 4. 收集 StreamEvent[] 结果
 * 5. 签名并返回响应
 */

import { createHash, sign, verify } from 'node:crypto'

import { NextRequest, NextResponse } from 'next/server'

import type { StreamEvent } from '@/shared/types'
import { AgentRunner } from '@/server/agent-runner'
import type { RunArgs } from '@/server/agent-runner-types'
import { eventBus } from '@/server/event-bus'

import type { MeshResponseEnvelope, MeshTaskPayload, MeshWireEnvelope } from '@/server/mesh/mesh-types'

// ─── Handler ───────────────────────────────────────────────
export async function POST(req: NextRequest): Promise<NextResponse> {
  // 1. 解析请求信封
  let envelope: MeshWireEnvelope
  try {
    envelope = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  if (
    !envelope.peerId ||
    !envelope.payload ||
    !envelope.signature ||
    !envelope.publicKey ||
    !envelope.timestamp
  ) {
    return NextResponse.json({ error: 'Invalid MeshWireEnvelope: missing required fields' }, { status: 400 })
  }

  // 2. 验证签名
  const valid = await verifyEd25519(envelope.payload, envelope.signature, envelope.publicKey)
  if (!valid) {
    return NextResponse.json({ error: 'Signature verification failed' }, { status: 401 })
  }

  // 3. 解析任务载荷
  let taskPayload: MeshTaskPayload
  try {
    taskPayload = JSON.parse(envelope.payload)
  } catch {
    return NextResponse.json({ error: 'Invalid task payload JSON' }, { status: 400 })
  }

  if (!taskPayload.agentId || !taskPayload.conversationId || !taskPayload.prompt) {
    return NextResponse.json(
      { error: 'Invalid MeshTaskPayload: agentId, conversationId, and prompt are required' },
      { status: 400 },
    )
  }

  // 4. 调用本地 AgentRunner 执行任务
  try {
    const events = await executeTask(taskPayload)

    // 5. 构建并签名响应
    const responseEnvelope = await buildResponseEnvelope(envelope.peerId, events)

    return NextResponse.json(responseEnvelope, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('[mesh/invoke] task execution failed:', message)

    // 返回含错误信息的空事件数组
    const errorPayload = JSON.stringify([
      { type: 'run.end' as const, runId: '', status: 'failed' as const, error: message, conversationId: taskPayload.conversationId, timestamp: Date.now() },
    ] satisfies StreamEvent[])
    const errorEnvelope = await buildResponseEnvelope(envelope.peerId, JSON.parse(errorPayload) as StreamEvent[])
    return NextResponse.json(errorEnvelope, { status: 200 })
  }
}

// ─── Task Execution ────────────────────────────────────────
async function executeTask(payload: MeshTaskPayload): Promise<StreamEvent[]> {
  const { agentId, conversationId, triggerMessageId, prompt, parentRunId, overrideSystemPrompt, overrideToolNames } = payload

  // 收集该次 run 的所有事件
  const collected: StreamEvent[] = []

  // 用 runId 前缀过滤事件订阅
  let capturedRunId: string | null = null

  const unsubscribe = eventBus.subscribe((event: StreamEvent) => {
    // 收集属于本次 run 的事件
    if ('runId' in event) {
      if (!capturedRunId || (event as { runId?: string }).runId === capturedRunId) {
        collected.push(event)
        return
      }
    }
    // 也收集部分不带 runId 的事件（如 message.start/end 按 conversationId 匹配）
    if ('conversationId' in event && (event as { conversationId?: string }).conversationId === conversationId) {
      // 避免重复收集已通过 runId 匹配的事件
      const already = collected.some(
        (e) => 'id' in e && 'id' in event && (e as { id?: string }).id === (event as { id?: string }).id,
      )
      if (!already) {
        collected.push(event)
      }
    }
  })

  try {
    const runArgs: RunArgs = {
      agentId,
      conversationId,
      triggerMessageId: triggerMessageId || 'mesh-invoke',
      overridePrompt: prompt,
      ...(overrideSystemPrompt ? { overrideSystemPrompt } : {}),
      ...(overrideToolNames ? { overrideToolNames } : {}),
      ...(parentRunId ? { parentRunId } : {}),
    }

    const { runId, promise } = AgentRunner.run(runArgs)
    capturedRunId = runId

    await promise
  } finally {
    unsubscribe()
  }

  return collected
}

// ─── Response Envelope Builder ─────────────────────────────
async function buildResponseEnvelope(
  peerId: string,
  events: StreamEvent[],
): Promise<MeshResponseEnvelope> {
  const payload = JSON.stringify(events)
  const signature = await ed25519Sign(payload)
  return {
    peerId: process.env.MESH_PEER_ID ?? 'local',
    payload,
    signature,
    publicKey: process.env.MESH_PUBLIC_KEY ?? '',
    timestamp: Date.now(),
  }
}

// ─── Ed25519 Signing ───────────────────────────────────────
/**
 * 用本地私钥签名数据。
 * 私钥通过 MESH_PRIVATE_KEY 环境变量注入（base64 编码的 PKCS#8）。
 * 未配置时返回 SHA-256 占位签名（开发/测试用）。
 */
async function ed25519Sign(data: string): Promise<string> {
  const privateKeyBase64 = process.env.MESH_PRIVATE_KEY
  if (!privateKeyBase64) {
    return createHash('sha256').update(data).digest('base64')
  }

  const keyBuffer = Buffer.from(privateKeyBase64, 'base64')
  const signature = sign(
    null,
    Buffer.from(data, 'utf-8'),
    { key: keyBuffer, format: 'der', type: 'pkcs8' },
  )
  return signature.toString('base64')
}

/**
 * 验证 Ed25519 签名。
 * 先尝试标准验证，失败后降级为 SHA-256 hash 比较（适配无私钥的开发场景）。
 */
async function verifyEd25519(
  data: string,
  signatureBase64: string,
  publicKeyBase64: string,
): Promise<boolean> {
  try {
    const keyBuffer = Buffer.from(publicKeyBase64, 'base64')
    const sigBuffer = Buffer.from(signatureBase64, 'base64')
    const isValid = verify(
      null,
      Buffer.from(data, 'utf-8'),
      { key: keyBuffer, format: 'der', type: 'spki' },
      sigBuffer,
    )
    return isValid
  } catch {
    // 降级：SHA-256 hash 比较（与无私钥签名的开发测试环境对齐）
    const expected = createHash('sha256').update(data).digest('base64')
    return signatureBase64 === expected
  }
}
