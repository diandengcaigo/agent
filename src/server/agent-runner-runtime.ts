import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'

import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { AgentRow, WorkspaceRow } from '@/db/schema'
import type {
  AgentTaskStatusToolReport,
  MessagePart,
  StreamEvent,
  TaskResultReport,
} from '@/shared/types'
import { estimateTokens, getModelLimits } from '@/shared/model-registry'

import type { AdapterAttachment, AdapterInput } from './adapters/types'
import { eventBus } from './event-bus'
import { prefixPromptWithContextSummary } from './context-compaction-service'
import { buildHistoryFor } from './conversation-context'
import { buildAgentHubToolGuidance as buildAgentHubToolGuidanceV2, buildWorkspaceContextBlock as buildWorkspaceContextBlockV2, GROUP_CHAT_SYSTEM_NOTE as GROUP_CHAT_SYSTEM_NOTE_V2 } from './agent-runner-prompts'
import { isTaskResultReportToolName, readTaskResultReportFromToolResult } from './task-result-report'
import { isTaskStatusReportToolName, readTaskStatusReportFromToolResult } from './task-status-report'
import { matchSkillsForAgent, renderSkillsForPrompt, recordSkillUse } from './skill-service'
import { retrieveRelevantMemories, renderMemoriesForPrompt } from './project-memory-service'
import { getAppSettings } from './settings-service'
import { resolveAgentMcpServers } from './mcp-service'
import { getEffectiveCwd } from './workspace-utils'
import { persistEvent, pickSettingsKey } from './agent-runner-runtime-persistence'

import type { RunArgs, RunExecutionResult } from './agent-runner-types'

type ToolCallEvent = Extract<StreamEvent, { type: 'tool.call' }>
type ToolCallControl =
  | void
  | {
      stop: true
      result?: unknown
      isError?: boolean
    }

function publish(event: StreamEvent): void {
  eventBus.publish(event)
}

export async function buildAdapterInput(
  args: RunArgs,
  agent: AgentRow,
  runId: string,
  prompt: string,
  workspace: WorkspaceRow,
  toolNames: string[],
  systemPromptOverride: string | undefined,
  attachments: AdapterAttachment[],
): Promise<AdapterInput> {
  const effectiveCwd = getEffectiveCwd(workspace)
  const baseSystemPrompt = systemPromptOverride ?? agent.systemPrompt
  let systemPromptWithWorkspace = buildWorkspaceContextBlockV2(workspace) + '\n\n' + baseSystemPrompt
  const toolGuidance = buildAgentHubToolGuidanceV2(agent, toolNames, workspace)
  if (toolGuidance) systemPromptWithWorkspace += '\n\n' + toolGuidance

  if (agent.skillIds?.length) {
    const skills = await matchSkillsForAgent(agent.id, prompt).catch((err) => {
      console.warn('[agent-runner] skill matching failed', err)
      return []
    })
    if (skills.length > 0) {
      systemPromptWithWorkspace += '\n\n' + renderSkillsForPrompt(skills)
      skills.forEach((s) => recordSkillUse(s.id, true).catch(() => undefined))
    }
  }

  const conv = await db.query.conversations.findFirst({
    where: eq(schema.conversations.id, args.conversationId),
    columns: { projectId: true },
  }).catch(() => null)
  if (conv?.projectId) {
    const memories = await retrieveRelevantMemories(conv.projectId, prompt, 5).catch((err) => {
      console.warn('[agent-runner] memory retrieval failed', err)
      return []
    })
    if (memories.length > 0) {
      systemPromptWithWorkspace += '\n\n' + renderMemoriesForPrompt(memories)
    }
  }

  // Inject taste-skill style knobs
  try {
    const tasteSettings = await getAppSettings()
    if (tasteSettings.designVariance != null || tasteSettings.motionIntensity != null || tasteSettings.visualDensity != null) {
      systemPromptWithWorkspace += '\n\n## Frontend Taste Controls\n\n' +
        'When generating frontend code, respect these style preferences:\n' +
        `- Design variance (0=strict tokens, 100=creative): ${tasteSettings.designVariance ?? 50}\n` +
        `- Motion intensity (0=minimal, 100=expressive): ${tasteSettings.motionIntensity ?? 50}\n` +
        `- Visual density (0=spacious, 100=compact): ${tasteSettings.visualDensity ?? 50}\n`
    }
  } catch { /* settings unavailable — skip taste injection */ }

  let effectiveApiKey = agent.apiKey
  let effectiveApiBaseUrl = agent.apiBaseUrl
  if (!effectiveApiKey || (!effectiveApiBaseUrl && agent.adapterName === 'claude-code')) {
    const settings = await getAppSettings()
    if (!effectiveApiKey) {
      effectiveApiKey = pickSettingsKey(settings, agent)
    }
    if (!effectiveApiBaseUrl && agent.adapterName === 'claude-code') {
      effectiveApiBaseUrl = settings.anthropicBaseUrl
    }
  }

  let history: ChatCompletionMessageParam[] = []
  if (agent.adapterName === 'custom' && !args.overridePrompt) {
    const conv = await db.query.conversations.findFirst({
      where: eq(schema.conversations.id, args.conversationId),
    })
    if ((conv?.agentIds.length ?? 0) > 1) {
      systemPromptWithWorkspace += '\n\n' + GROUP_CHAT_SYSTEM_NOTE_V2
    }

    const limits = getModelLimits(agent.modelProvider, agent.modelId)
    const promptEstimate =
      estimateTokens(systemPromptWithWorkspace) + estimateTokens(prompt) + 512
    const historyBudget = Math.max(0, limits.contextWindow - limits.outputReserve - promptEstimate)
    history = await buildHistoryFor(agent.id, args.conversationId, {
      excludeMessageId: args.triggerMessageId,
      tokenBudget: historyBudget,
    }).catch((err) => {
      console.warn('[agent-runner] buildHistoryFor failed; continuing without history', err)
      return []
    })
  }

  let effectivePrompt = prompt
  if ((agent.adapterName === 'claude-code' || agent.adapterName === 'codex') && !args.overridePrompt) {
    effectivePrompt = await prefixPromptWithContextSummary(args.conversationId, prompt).catch((err) => {
      console.warn('[agent-runner] prefixPromptWithContextSummary failed; continuing without summary', err)
      return prompt
    })
  }

  return {
    agentId: agent.id,
    conversationId: args.conversationId,
    runId,
    prompt: effectivePrompt,
    workspacePath: effectiveCwd,
    systemPrompt: systemPromptWithWorkspace,
    apiKey: effectiveApiKey,
    apiBaseUrl: effectiveApiBaseUrl,
    modelId: agent.modelId,
    toolNames,
    workspacePathAllowlist: agent.workspacePathAllowlist,
    mcpServers: agent.mcpServerIds?.length
      ? await resolveAgentMcpServers(agent.mcpServerIds)
      : undefined,
    attachments: attachments.length > 0 ? attachments : undefined,
    history: history.length > 0 ? history : undefined,
    customConfig:
      agent.adapterName === 'custom' && agent.modelProvider && agent.modelId
        ? {
            modelProvider: agent.modelProvider,
            supportsVision: agent.supportsVision,
          }
        : undefined,
  }
}

export async function consumeStream(
  stream: AsyncIterable<StreamEvent>,
  agentId: string,
  runId: string,
  onToolCall?: (event: ToolCallEvent) => ToolCallControl,
  onTaskStatusReport?: (report: AgentTaskStatusToolReport) => Promise<void>,
): Promise<RunExecutionResult> {
  const partsBuffer = new Map<string, MessagePart[]>()
  const artifactIds: string[] = []
  const outputMessageIds: string[] = []
  const outputArtifacts: Record<string, string> = {}
  const outputKeyByArtifactId = new Map<string, string>()
  const toolNameByCallId = new Map<string, string>()
  const linkedArtifactIds = new Set<string>()
  const pendingArtifactRefsByMessageId = new Map<string, string[]>()
  let taskReport: TaskResultReport | undefined
  let taskStatusReport: AgentTaskStatusToolReport | undefined
  let currentMessageId: string | null = null

  function recordArtifactForCurrentMessage(artifactId: string) {
    if (!artifactIds.includes(artifactId)) artifactIds.push(artifactId)
    if (!currentMessageId || linkedArtifactIds.has(artifactId)) return

    const pending = pendingArtifactRefsByMessageId.get(currentMessageId) ?? []
    if (!pending.includes(artifactId)) pending.push(artifactId)
    pendingArtifactRefsByMessageId.set(currentMessageId, pending)
  }

  async function flushArtifactRefs(messageId: string, conversationId: string) {
    const pending = pendingArtifactRefsByMessageId.get(messageId)
    if (!pending?.length) return

    const parts = partsBuffer.get(messageId) ?? []
    for (const artifactId of pending) {
      if (linkedArtifactIds.has(artifactId)) continue
      const partIndex = parts.length
      const refPart: MessagePart = { type: 'artifact_ref', artifactId }
      parts.push(refPart)
      linkedArtifactIds.add(artifactId)

      publish({
        type: 'part.start',
        conversationId,
        timestamp: Date.now(),
        messageId,
        partIndex,
        part: refPart,
      })
    }

    pendingArtifactRefsByMessageId.delete(messageId)
    partsBuffer.set(messageId, parts)
    await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, messageId))
  }

  for await (const event of stream) {
    if (event.type === 'message.start') currentMessageId = event.messageId
    if (event.type === 'tool.call') toolNameByCallId.set(event.callId, event.toolName)
    if (event.type === 'message.end') {
      await flushArtifactRefs(event.messageId, event.conversationId)
    }

    await persistEvent(event, partsBuffer, runId, agentId, outputMessageIds, artifactIds)
    publish(event)

    if (event.type === 'artifact.create') {
      const outputKey = outputKeyByArtifactId.get(event.artifact.id)
      if (outputKey) outputArtifacts[outputKey] = event.artifact.id
    }

    if (event.type === 'artifact.create' && currentMessageId) {
      recordArtifactForCurrentMessage(event.artifact.id)
    }

    if (event.type === 'deploy.status') {
      const parts = partsBuffer.get(event.messageId) ?? []
      const partIndex = parts.length
      const deployPart: MessagePart = { type: 'deploy_status', deployment: event.deployment }
      parts.push(deployPart)
      partsBuffer.set(event.messageId, parts)
      await db.update(schema.messages).set({ parts }).where(eq(schema.messages.id, event.messageId))

      publish({
        type: 'part.start',
        conversationId: event.conversationId,
        timestamp: Date.now(),
        messageId: event.messageId,
        partIndex,
        part: deployPart,
      })
    }

    if (event.type === 'message.end') currentMessageId = null
    if (event.type === 'tool.result') {
      const toolName = toolNameByCallId.get(event.callId)
      if (toolName && !event.isError && isTaskStatusReportToolName(toolName)) {
        const report = readTaskStatusReportFromToolResult(event.result)
        if (report) {
          taskStatusReport = report
          await onTaskStatusReport?.(report)
          if (report.type === 'blocked' || report.type === 'handoff_requested') break
        }
      }
      if (toolName && !event.isError && isTaskResultReportToolName(toolName)) {
        const report = readTaskResultReportFromToolResult(event.result)
        if (report) taskReport = report
      }
      const handoff = readArtifactHandoffResult(event.result)
      if (handoff) outputKeyByArtifactId.set(handoff.artifactId, handoff.outputKey)
      const artifactId = readArtifactResultId(event.result)
      if (toolName === 'write_artifact' && artifactId) {
        recordArtifactForCurrentMessage(artifactId)
      }
    }
    if (event.type === 'tool.call') {
      const control = onToolCall?.(event)
      if (control?.stop) {
        if ('result' in control) {
          const resultEvent: StreamEvent = {
            type: 'tool.result',
            conversationId: event.conversationId,
            timestamp: Date.now(),
            messageId: event.messageId,
            callId: event.callId,
            result: control.result,
            isError: control.isError ?? false,
          }
          await persistEvent(resultEvent, partsBuffer, runId, agentId, outputMessageIds, artifactIds)
          publish(resultEvent)
        }

        const endEvent: StreamEvent = {
          type: 'message.end',
          conversationId: event.conversationId,
          timestamp: Date.now(),
          messageId: event.messageId,
        }
        await persistEvent(endEvent, partsBuffer, runId, agentId, outputMessageIds, artifactIds)
        publish(endEvent)
        currentMessageId = null
        break
      }
    }
  }

  return {
    artifactIds,
    outputMessageIds,
    outputArtifacts,
    ...(taskReport ? { taskReport } : {}),
    ...(taskStatusReport ? { taskStatusReport } : {}),
  }
}

function readArtifactHandoffResult(result: unknown): { artifactId: string; outputKey: string } | null {
  if (result === null || typeof result !== 'object') return null
  const value = result as { artifactId?: unknown; outputKey?: unknown }
  if (typeof value.artifactId !== 'string' || typeof value.outputKey !== 'string') return null
  if (!value.outputKey.trim()) return null
  return { artifactId: value.artifactId, outputKey: value.outputKey }
}

function readArtifactResultId(result: unknown): string | null {
  if (result === null || typeof result !== 'object') return null
  const value = result as { artifactId?: unknown; value?: unknown }
  if (typeof value.artifactId === 'string') return value.artifactId
  if (value.value === null || typeof value.value !== 'object') return null
  const nested = value.value as { artifactId?: unknown }
  return typeof nested.artifactId === 'string' ? nested.artifactId : null
}
