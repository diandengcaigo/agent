import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow } from '@/db/schema'
import type { MessagePart, StreamEvent } from '@/shared/types'

import { getAppSettings } from './settings-service'
import { heartbeatDurableWorkflow } from './durable-workflow-service'

export async function persistEvent(
  event: StreamEvent,
  partsBuffer: Map<string, MessagePart[]>,
  runId: string,
  agentId: string,
  outputMessageIds: string[],
  artifactIds: string[],
): Promise<void> {
  switch (event.type) {
    case 'run.usage': {
      await db
        .update(schema.agentRuns)
        .set({ usage: event.usage })
        .where(eq(schema.agentRuns.id, event.runId))
      await heartbeatDurableWorkflowByRun(event.runId, 'run.usage')
      return
    }
    case 'message.usage': {
      await db
        .update(schema.messages)
        .set({ usage: event.usage })
        .where(eq(schema.messages.id, event.messageId))
      await heartbeatDurableWorkflowByRun(runId, 'message.usage')
      return
    }
    case 'message.start': {
      partsBuffer.set(event.messageId, [])
      outputMessageIds.push(event.messageId)
      await db.insert(schema.messages).values({
        id: event.messageId,
        conversationId: event.conversationId,
        role: 'agent',
        agentId,
        parts: [],
        status: 'streaming',
        mentionedAgentIds: [],
        runId,
        createdAt: event.timestamp,
      })
      await heartbeatDurableWorkflowByRun(runId, 'message.start')
      return
    }
    case 'part.start': {
      const parts = partsBuffer.get(event.messageId) ?? []
      parts[event.partIndex] = event.part
      partsBuffer.set(event.messageId, parts)
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, event.messageId))
      await heartbeatDurableWorkflowByRun(runId, 'part.start')
      return
    }
    case 'part.delta': {
      const parts = partsBuffer.get(event.messageId)
      if (!parts) return
      const part = parts[event.partIndex]
      if (!part) return
      if (event.delta.type === 'text.append' && part.type === 'text') part.content += event.delta.text
      else if (event.delta.type === 'thinking.append' && part.type === 'thinking') part.content += event.delta.text
      else if (event.delta.type === 'code.append' && part.type === 'code') part.content += event.delta.text
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, event.messageId))
      await heartbeatDurableWorkflowByRun(runId, 'part.delta')
      return
    }
    case 'tool.call': {
      const parts = partsBuffer.get(event.messageId) ?? []
      parts.push({
        type: 'tool_use',
        callId: event.callId,
        toolName: event.toolName,
        args: event.args,
      })
      partsBuffer.set(event.messageId, parts)
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, event.messageId))
      await heartbeatDurableWorkflowByRun(runId, 'tool.call')
      return
    }
    case 'tool.result': {
      const parts = partsBuffer.get(event.messageId) ?? []
      parts.push({
        type: 'tool_result',
        callId: event.callId,
        result: event.result,
        isError: event.isError,
      })
      partsBuffer.set(event.messageId, parts)
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, event.messageId))
      await heartbeatDurableWorkflowByRun(runId, 'tool.result')
      return
    }
    case 'message.end': {
      await db
        .update(schema.messages)
        .set({ status: 'complete' })
        .where(eq(schema.messages.id, event.messageId))
      partsBuffer.delete(event.messageId)
      await heartbeatDurableWorkflowByRun(runId, 'message.end')
      return
    }
    case 'artifact.create': {
      artifactIds.push(event.artifact.id)
      await heartbeatDurableWorkflowByRun(runId, 'artifact.create')
      return
    }
    default:
      return
  }
}

async function heartbeatDurableWorkflowByRun(runId: string, signal: string): Promise<void> {
  const workflow = await db.query.durableWorkflowInstances.findFirst({
    where: eq(schema.durableWorkflowInstances.runId, runId),
  })
  if (!workflow) return
  await heartbeatDurableWorkflow(workflow.id, { signal })
}

export function pickSettingsKey(
  settings: Awaited<ReturnType<typeof getAppSettings>>,
  agent: AgentRow,
): string | null {
  if (agent.adapterName === 'claude-code') {
    return (
      settings.anthropicApiKey ??
      process.env.ANTHROPIC_AUTH_TOKEN ??
      process.env.ANTHROPIC_API_KEY ??
      null
    )
  }
  if (agent.adapterName === 'codex') {
    return settings.openaiApiKey ?? process.env.CODEX_API_KEY ?? process.env.OPENAI_API_KEY ?? null
  }
  switch (agent.modelProvider) {
    case 'anthropic':
      return settings.anthropicApiKey ?? process.env.ANTHROPIC_API_KEY ?? null
    case 'openai':
      return settings.openaiApiKey ?? process.env.OPENAI_API_KEY ?? null
    case 'deepseek':
      return settings.deepseekApiKey ?? process.env.DEEPSEEK_API_KEY ?? null
    case 'volcano-ark':
      return settings.arkApiKey ?? process.env.ARK_API_KEY ?? null
    case 'openai-compatible':
      return null
    default:
      return null
  }
}
