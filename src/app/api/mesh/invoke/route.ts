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

import { NextRequest, NextResponse } from 'next/server'

import type { StreamEvent } from '@/shared/types'
import { AgentRunner } from '@/server/agent-runner'
import type { RunArgs } from '@/server/agent-runner-types'
import { eventBus } from '@/server/event-bus'
import { sign, verify } from '@/server/mesh/signer'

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
  const valid = verify(envelope)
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
  return sign({
    peerId: process.env.MESH_PEER_ID ?? 'local',
    payload,
    signature: '',
    publicKey: '',
    timestamp: Date.now(),
  })
}


