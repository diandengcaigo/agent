import { readFileSync } from 'node:fs'

import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'

import { newMessageId } from '@/server/ids'
import {
  createExternalMcpConnectionPool,
  createExternalMcpSession,
  isExternalMcpToolName,
  type ExternalMcpSession,
} from '@/server/external-mcp-client'
import { toolRegistry } from '@/server/tools/registry'
import type { ToolContext } from '@/server/tools/types'
import { pendingMcpToolApprovals } from '@/server/pending-mcp-tool-approvals'
import type { DeployStatusRecord, ModelProvider, StreamEvent } from '@/shared/types'

import { resolveCustomProviderClientConfig } from './custom-provider-client'
import type { AdapterAttachment, AdapterInput, AgentPlatformAdapter } from './types'

/**
 * CustomAgentAdapter —— 自配置 Agent 的适配器。
 *
 * 通过 openai SDK 调用底层模型（OpenAI Chat Completions 兼容协议），
 * 自己实现 tool loop：流式拉模型输出 → 解析 tool_calls → 调用 ToolExecutor →
 * 把结果回灌到 messages → 续写下一轮，直到模型不再调工具。
 *
 * 详细规格见 specs/05-adapter-interface.md。
 */

type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam

interface AccumulatingToolCall {
  id: string
  name: string
  argsBuffer: string
}

type CustomModelClient = OpenAI | Anthropic

interface CustomAgentAdapterDeps {
  buildClient?: (
    provider: ModelProvider,
    overrideKey?: string | null,
    apiBaseUrl?: string | null,
  ) => CustomModelClient
  createExternalMcpSession?: typeof createExternalMcpSession
}

/** 防止单条 user message 塞太多图片（token 爆炸 + provider 通常有上限） */
const MAX_IMAGES_PER_MESSAGE = 5
const externalMcpConnectionPool = createExternalMcpConnectionPool()

export class CustomAgentAdapter implements AgentPlatformAdapter {
  readonly name = 'custom' as const
  private readonly buildClient: NonNullable<CustomAgentAdapterDeps['buildClient']>
  private readonly createExternalMcpSession: NonNullable<CustomAgentAdapterDeps['createExternalMcpSession']>
  private readonly useDefaultExternalMcpSession: boolean

  constructor(deps: CustomAgentAdapterDeps = {}) {
    this.buildClient = deps.buildClient ?? buildClient
    this.createExternalMcpSession = deps.createExternalMcpSession ?? createExternalMcpSession
    this.useDefaultExternalMcpSession = !deps.createExternalMcpSession
  }

  async *stream(input: AdapterInput, signal: AbortSignal): AsyncIterable<StreamEvent> {
    if (!input.customConfig) {
      throw new Error('CustomAgentAdapter requires customConfig')
    }
    if (!input.modelId) {
      throw new Error('CustomAgentAdapter requires modelId')
    }
    const { modelProvider, supportsVision } = input.customConfig
    const modelId = input.modelId
    const systemPrompt = input.systemPrompt
    const apiKey = input.apiKey

    const client = this.buildClient(modelProvider, apiKey, input.apiBaseUrl) as OpenAI

    const toolDefs = toolRegistry.resolve(input.toolNames)
    let externalMcpSession: ExternalMcpSession | null = null
    try {
      externalMcpSession = await this.createExternalMcpSession(input.mcpServers, {
        ...(this.useDefaultExternalMcpSession ? { connectionPool: externalMcpConnectionPool } : {}),
        approveMcpToolCall: ({ server, toolName, exportedToolName, args }) =>
          pendingMcpToolApprovals.waitForApproval({
            conversationId: input.conversationId,
            agentId: input.agentId,
            runId: input.runId,
            serverName: server.name,
            toolName,
            exportedToolName,
            args,
            abortSignal: signal,
          }),
      })
    } catch (err) {
      console.warn('[CustomAgentAdapter] failed to initialize external MCP session', err)
    }
    for (const error of externalMcpSession?.errors ?? []) {
      console.warn(`[CustomAgentAdapter] external MCP server "${error.serverName}" unavailable: ${error.error}`)
    }
    const apiTools = [...toolDefs.map(toApiTool), ...(externalMcpSession?.tools ?? []).map(toApiTool)]

    const ctx: ToolContext = {
      conversationId: input.conversationId,
      workspacePath: input.workspacePath,
      agentId: input.agentId,
      runId: input.runId,
      abortSignal: signal,
    }

    // 构造 user message content：若 agent 声明 vision + 实际有图片，走 multimodal blocks
    const imageAttachments =
      input.attachments?.filter((a) => a.kind === 'image').slice(0, MAX_IMAGES_PER_MESSAGE) ?? []
    const useMultimodal = !!supportsVision && imageAttachments.length > 0

    const userContent: ChatMessage['content'] = useMultimodal
      ? buildMultimodalUserContent(input.prompt, imageAttachments)
      : input.prompt

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      // 跨 run 历史：spec 13 序列化的对话上下文。空数组时行为与旧版一致（向后兼容）。
      ...(input.history ?? []),
      { role: 'user', content: userContent },
    ]

    if (modelProvider === 'anthropic') {
      for await (const event of runAnthropicCustomAgent({
        input,
        signal,
        modelId,
        systemPrompt,
        apiKey,
        apiBaseUrl: input.apiBaseUrl,
        apiTools,
        messages,
        externalMcpSession,
        toolCtx: ctx,
        supportsVision: !!supportsVision,
      })) {
        yield event
      }
      return
    }

    const MAX_TURNS = 8
    let turn = 0
    // 跨 turn 累加 token 用量；run 结束前 yield run.usage 给 AgentRunner 落库
    const runUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
      lastInputTokens: 0,
    }

    try {
      while (turn < MAX_TURNS) {
      if (signal.aborted) return
      turn++

      const messageId = newMessageId()
      yield baseEvent(input, {
        type: 'message.start',
        messageId,
        agentId: input.agentId,
        runId: input.runId,
      })

      let textPartIndex = -1
      let textBuffer = ''
      let thinkingPartIndex = -1
      let reasoningBuffer = ''
      let nextPartIndex = 0
      const toolCallBuffer = new Map<number, AccumulatingToolCall>()

      let stream: Awaited<ReturnType<typeof client.chat.completions.create>>
      try {
        stream = await client.chat.completions.create(
          {
            model: modelId,
            messages,
            tools: apiTools.length > 0 ? apiTools : undefined,
            stream: true,
            stream_options: { include_usage: true },
          },
          { signal },
        )
      } catch (err) {
        yield baseEvent(input, { type: 'message.end', messageId })
        throw err
      }

      let finishReason: string | null = null
      // 本 turn 单条 message 的 usage（per-message）；与 runUsage 同时维护
      const msgUsage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0 }

      for await (const chunk of stream as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>) {
        if (signal.aborted) return
        // Final usage chunk (stream_options.include_usage)：choices 通常空，只携 usage。
        // DeepSeek 还附带 prompt_cache_hit_tokens / prompt_cache_miss_tokens。
        const usage = (chunk as { usage?: Record<string, number> | null }).usage
        if (usage) {
          const inp = usage.prompt_tokens ?? 0
          const out = usage.completion_tokens ?? 0
          const cached = usage.prompt_cache_hit_tokens ?? usage.cached_tokens ?? 0
          msgUsage.inputTokens += inp
          msgUsage.outputTokens += out
          msgUsage.cacheReadTokens += cached
          runUsage.inputTokens += inp
          runUsage.outputTokens += out
          runUsage.cacheReadTokens += cached
          runUsage.lastInputTokens = inp
        }
        const choice = chunk.choices[0]
        if (!choice) continue
        // DeepSeek V4/R1 等 thinking-mode 模型在 delta 上加了 reasoning_content
        // 字段，OpenAI SDK 的官方类型不含，这里宽放成扩展形态。
        const delta = choice.delta as OpenAI.Chat.Completions.ChatCompletionChunk['choices'][number]['delta'] & {
          reasoning_content?: string
        }

        // —— reasoning_content (thinking mode) —— 先 yield 出来让 UI 渲染 thinking part
        if (typeof delta.reasoning_content === 'string' && delta.reasoning_content.length > 0) {
          if (thinkingPartIndex < 0) {
            thinkingPartIndex = nextPartIndex++
            yield baseEvent(input, {
              type: 'part.start',
              messageId,
              partIndex: thinkingPartIndex,
              part: { type: 'thinking', content: '' },
            })
          }
          reasoningBuffer += delta.reasoning_content
          yield baseEvent(input, {
            type: 'part.delta',
            messageId,
            partIndex: thinkingPartIndex,
            delta: { type: 'thinking.append', text: delta.reasoning_content },
          })
        }

        if (typeof delta.content === 'string' && delta.content.length > 0) {
          if (textPartIndex < 0) {
            textPartIndex = nextPartIndex++
            yield baseEvent(input, {
              type: 'part.start',
              messageId,
              partIndex: textPartIndex,
              part: { type: 'text', content: '' },
            })
          }
          textBuffer += delta.content
          yield baseEvent(input, {
            type: 'part.delta',
            messageId,
            partIndex: textPartIndex,
            delta: { type: 'text.append', text: delta.content },
          })
        }

        if (delta.tool_calls) {
          for (const tcd of delta.tool_calls) {
            const idx = tcd.index
            let entry = toolCallBuffer.get(idx)
            if (!entry) {
              entry = { id: '', name: '', argsBuffer: '' }
              toolCallBuffer.set(idx, entry)
            }
            if (tcd.id) entry.id = tcd.id
            if (tcd.function?.name) entry.name = tcd.function.name
            if (tcd.function?.arguments) entry.argsBuffer += tcd.function.arguments
          }
        }

        if (choice.finish_reason) finishReason = choice.finish_reason
      }

      if (thinkingPartIndex >= 0) {
        yield baseEvent(input, { type: 'part.end', messageId, partIndex: thinkingPartIndex })
      }
      if (textPartIndex >= 0) {
        yield baseEvent(input, { type: 'part.end', messageId, partIndex: textPartIndex })
      }

      const toolCalls = Array.from(toolCallBuffer.values()).filter((tc) => tc.id && tc.name)

      // 写回 assistant message
      // DeepSeek thinking-mode 模型要求把 reasoning_content 一起回传到下一轮，
      // 否则 API 返回 "The reasoning_content in the thinking mode must be passed back".
      // OpenAI SDK 类型不识 reasoning_content，用扩展 cast。
      const assistantMsg = {
        role: 'assistant' as const,
        content: textBuffer || null,
        tool_calls:
          toolCalls.length > 0
            ? toolCalls.map((tc) => ({
                id: tc.id,
                type: 'function' as const,
                function: { name: tc.name, arguments: tc.argsBuffer || '{}' },
              }))
            : undefined,
        ...(reasoningBuffer ? { reasoning_content: reasoningBuffer } : {}),
      }
      messages.push(assistantMsg as ChatMessage)

      if (toolCalls.length === 0 || finishReason === 'stop') {
        if (msgUsage.inputTokens > 0 || msgUsage.outputTokens > 0) {
          yield baseEvent(input, { type: 'message.usage', messageId, usage: msgUsage })
        }
        yield baseEvent(input, { type: 'message.end', messageId })
        yield baseEvent(input, {
          type: 'run.usage',
          runId: input.runId,
          usage: { ...runUsage, model: modelId },
        })
        return
      }

      // 执行工具
      for (const tc of toolCalls) {
        let args: unknown
        try {
          args = tc.argsBuffer ? JSON.parse(tc.argsBuffer) : {}
        } catch {
          args = {}
        }

        yield baseEvent(input, {
          type: 'tool.call',
          messageId,
          callId: tc.id,
          toolName: tc.name,
          args,
        })

        const result =
          externalMcpSession && isExternalMcpToolName(tc.name)
            ? await externalMcpSession.callTool(tc.name, args)
            : await toolRegistry.execute(tc.name, args, ctx)
        const value = result.ok ? result.value : { error: result.error }

        yield baseEvent(input, {
          type: 'tool.result',
          messageId,
          callId: tc.id,
          result: value,
          isError: !result.ok,
        })

        // 工具结果含 artifactId 视为「创建了产物」的约定，统一由 adapter 发布
        // artifact.create 事件，让上层 AgentRunner 注入 artifact_ref part。
        if (tc.name === 'write_artifact' && result.ok && hasArtifactId(value)) {
          const artifactId = (value as { artifactId: string }).artifactId
          const { db, schema } = await import('@/db/client')
          const { eq } = await import('drizzle-orm')
          const artifact = await db.query.artifacts.findFirst({
            where: eq(schema.artifacts.id, artifactId),
          })
          if (artifact) {
            yield baseEvent(input, {
              type: 'artifact.create',
              artifact: {
                id: artifact.id,
                conversationId: artifact.conversationId,
                type: artifact.type,
                title: artifact.title,
                content: artifact.content,
                version: artifact.version,
                parentArtifactId: artifact.parentArtifactId ?? undefined,
                createdByAgentId: artifact.createdByAgentId,
                createdAt: artifact.createdAt,
              },
            })
          }
        }

        if (
          (tc.name === 'deploy_artifact' || tc.name === 'deploy_workspace') &&
          result.ok &&
          isDeployStatusRecord(value)
        ) {
          yield baseEvent(input, {
            type: 'deploy.status',
            messageId,
            deployment: value,
          })
        }

        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(value),
        })
      }

      if (msgUsage.inputTokens > 0 || msgUsage.outputTokens > 0) {
        yield baseEvent(input, { type: 'message.usage', messageId, usage: msgUsage })
      }
      yield baseEvent(input, { type: 'message.end', messageId })
      // 继续下一轮
    }
    // 到达 MAX_TURNS 兜底：把累计 usage emit 一下（正常路径在 line 232 已 emit 过 + return）
    yield baseEvent(input, {
      type: 'run.usage',
      runId: input.runId,
      usage: { ...runUsage, model: modelId },
    })
    } finally {
      await externalMcpSession?.close()
    }
  }
}

// ─── 辅助 ────────────────────────────────────────────────

/**
 * OpenAI SDK 默认 maxRetries=2，对 408 / 429 / >= 500 / APIConnectionError 自动指数退避重试。
 * 这里显式声明同样的 2 次重试，让 spec 05 §「错误处理」承诺的「网络/速率限制重试」在代码层
 * 可见且可调（未来按 provider 调整时只动这一个常量）。
 *
 * 注意：重试只对「初始连接」生效；stream 一旦开始 emit chunks 就不会再重试。
 */
const MAX_API_RETRIES = 2

function buildClient(
  provider: ModelProvider,
  overrideKey?: string | null,
  apiBaseUrl?: string | null,
): OpenAI | Anthropic {
  if (provider === 'anthropic') {
    const config = resolveCustomProviderClientConfig(provider, overrideKey, apiBaseUrl)
    return config.baseURL
      ? new Anthropic({
          apiKey: null,
          authToken: config.apiKey,
          baseURL: config.baseURL,
          maxRetries: MAX_API_RETRIES,
        })
      : new Anthropic({
          apiKey: config.apiKey,
          maxRetries: MAX_API_RETRIES,
        })
  }
  return new OpenAI({
    ...resolveCustomProviderClientConfig(provider, overrideKey, apiBaseUrl),
    maxRetries: MAX_API_RETRIES,
  })
}

function toApiTool(t: {
  name: string
  description: string
  parameters: Record<string, unknown>
}): OpenAI.Chat.Completions.ChatCompletionTool {
  return {
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }
}

function hasArtifactId(value: unknown): value is { artifactId: string } {
  return (
    value !== null &&
    typeof value === 'object' &&
    'artifactId' in value &&
    typeof (value as { artifactId: unknown }).artifactId === 'string'
  )
}

function isDeployStatusRecord(value: unknown): value is DeployStatusRecord {
  return (
    value !== null &&
    typeof value === 'object' &&
    'id' in value &&
    typeof (value as { id: unknown }).id === 'string' &&
    'artifactId' in value &&
    typeof (value as { artifactId: unknown }).artifactId === 'string' &&
    'previewPath' in value &&
    typeof (value as { previewPath: unknown }).previewPath === 'string' &&
    'status' in value &&
    ((value as { status: unknown }).status === 'ready' ||
      (value as { status: unknown }).status === 'failed') &&
    'createdAt' in value &&
    typeof (value as { createdAt: unknown }).createdAt === 'number'
  )
}

/**
 * 构造 OpenAI 风格的多模态 user message content：
 *   [{ type: 'text', text: ... }, { type: 'image_url', image_url: { url: 'data:...' } }, ...]
 *
 * DeepSeek 兼容 OpenAI schema；Anthropic 的 image block 形态不同，目前 CustomAgentAdapter
 * 走 openai SDK + OpenAI-compatible endpoint，先只支持这一套。
 */
function buildMultimodalUserContent(
  prompt: string,
  images: AdapterAttachment[],
): OpenAI.Chat.Completions.ChatCompletionContentPart[] {
  const blocks: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
    { type: 'text', text: prompt },
  ]
  for (const img of images) {
    try {
      const data = readFileSync(img.absPath).toString('base64')
      blocks.push({
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType};base64,${data}`,
        },
      })
    } catch (err) {
      console.warn('[CustomAgentAdapter] failed to read image', img.absPath, err)
    }
  }
  return blocks
}

async function* runAnthropicCustomAgent(args: {
  input: AdapterInput
  signal: AbortSignal
  modelId: string
  systemPrompt: string
  apiKey: string | null
  apiBaseUrl: string | null
  apiTools: OpenAI.Chat.Completions.ChatCompletionTool[]
  messages: ChatMessage[]
  externalMcpSession: ExternalMcpSession | null
  toolCtx: ToolContext
  supportsVision: boolean
}): AsyncIterable<StreamEvent> {
  const client = buildAnthropicClient(args.apiKey, args.apiBaseUrl)
  const anthropicTools = args.apiTools.flatMap((tool) =>
    tool.type === 'function' ? [toAnthropicTool(tool)] : [],
  )
  const anthropicMessages = toAnthropicMessages(args.messages, args.supportsVision)
  const runUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    lastInputTokens: 0,
  }

  const MAX_TURNS = 8
  let turn = 0
  while (turn < MAX_TURNS) {
    if (args.signal.aborted) return
    turn++

    const messageId = newMessageId()
    yield baseEvent(args.input, {
      type: 'message.start',
      messageId,
      agentId: args.input.agentId,
      runId: args.input.runId,
    })

    let response: Anthropic.Message
    try {
      response = await client.messages.create({
        model: args.modelId,
        max_tokens: 4096,
        system: args.systemPrompt,
        messages: anthropicMessages,
        tools: anthropicTools.length > 0 ? anthropicTools : undefined,
      })
    } catch (err) {
      yield baseEvent(args.input, { type: 'message.end', messageId })
      throw err
    }

    const contentBlocks = response.content ?? []
    let textPartIndex = -1
    let thinkingPartIndex = -1
    let nextPartIndex = 0
    const toolCalls = contentBlocks.filter(isAnthropicToolUseBlock)

    for (const block of contentBlocks) {
      if (block.type === 'text' && block.text) {
        if (textPartIndex < 0) {
          textPartIndex = nextPartIndex++
          yield baseEvent(args.input, {
            type: 'part.start',
            messageId,
            partIndex: textPartIndex,
            part: { type: 'text', content: '' },
          })
        }
        yield baseEvent(args.input, {
          type: 'part.delta',
          messageId,
          partIndex: textPartIndex,
          delta: { type: 'text.append', text: block.text },
        })
      } else if (block.type === 'thinking' && block.thinking) {
        if (thinkingPartIndex < 0) {
          thinkingPartIndex = nextPartIndex++
          yield baseEvent(args.input, {
            type: 'part.start',
            messageId,
            partIndex: thinkingPartIndex,
            part: { type: 'thinking', content: '' },
          })
        }
        yield baseEvent(args.input, {
          type: 'part.delta',
          messageId,
          partIndex: thinkingPartIndex,
          delta: { type: 'thinking.append', text: block.thinking },
        })
      }
    }

    if (thinkingPartIndex >= 0) {
      yield baseEvent(args.input, { type: 'part.end', messageId, partIndex: thinkingPartIndex })
    }
    if (textPartIndex >= 0) {
      yield baseEvent(args.input, { type: 'part.end', messageId, partIndex: textPartIndex })
    }

    anthropicMessages.push({
      role: 'assistant',
      content: normalizeAnthropicAssistantContent(contentBlocks),
    })

    const usage = response.usage
    if (usage) {
      const inp = usage.input_tokens ?? 0
      const out = usage.output_tokens ?? 0
      const cachedCreation = usage.cache_creation_input_tokens ?? 0
      const cachedRead = usage.cache_read_input_tokens ?? 0
      runUsage.inputTokens += inp
      runUsage.outputTokens += out
      runUsage.cacheCreationTokens += cachedCreation
      runUsage.cacheReadTokens += cachedRead
      runUsage.lastInputTokens = inp
    }

    if (toolCalls.length === 0 || response.stop_reason !== 'tool_use') {
      if (usage && (usage.input_tokens > 0 || usage.output_tokens > 0)) {
        yield baseEvent(args.input, {
          type: 'message.usage',
          messageId,
          usage: {
            inputTokens: usage.input_tokens ?? 0,
            outputTokens: usage.output_tokens ?? 0,
            cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
            cacheReadTokens: usage.cache_read_input_tokens ?? 0,
          },
        })
      }
      yield baseEvent(args.input, { type: 'message.end', messageId })
      yield baseEvent(args.input, {
        type: 'run.usage',
        runId: args.input.runId,
        usage: { ...runUsage, model: args.modelId },
      })
      return
    }

    for (const block of toolCalls) {
      yield baseEvent(args.input, {
        type: 'tool.call',
        messageId,
        callId: block.id,
        toolName: block.name,
        args: block.input,
      })

      const result =
        args.externalMcpSession && isExternalMcpToolName(block.name)
          ? await args.externalMcpSession.callTool(block.name, block.input)
          : await toolRegistry.execute(block.name, block.input, args.toolCtx)
      const value = result.ok ? result.value : { error: result.error }

      yield baseEvent(args.input, {
        type: 'tool.result',
        messageId,
        callId: block.id,
        result: value,
        isError: !result.ok,
      })

      if (block.name === 'write_artifact' && result.ok && hasArtifactId(value)) {
        const artifactId = (value as { artifactId: string }).artifactId
        const { db, schema } = await import('@/db/client')
        const { eq } = await import('drizzle-orm')
        const artifact = await db.query.artifacts.findFirst({
          where: eq(schema.artifacts.id, artifactId),
        })
        if (artifact) {
          yield baseEvent(args.input, {
            type: 'artifact.create',
            artifact: {
              id: artifact.id,
              conversationId: artifact.conversationId,
              type: artifact.type,
              title: artifact.title,
              content: artifact.content,
              version: artifact.version,
              parentArtifactId: artifact.parentArtifactId ?? undefined,
              createdByAgentId: artifact.createdByAgentId,
              createdAt: artifact.createdAt,
            },
          })
        }
      }

      if (
        (block.name === 'deploy_artifact' || block.name === 'deploy_workspace') &&
        result.ok &&
        isDeployStatusRecord(value)
      ) {
        yield baseEvent(args.input, {
          type: 'deploy.status',
          messageId,
          deployment: value,
        })
      }

      anthropicMessages.push({
        role: 'user',
        content: [
          {
            type: 'tool_result',
            tool_use_id: block.id,
            content: JSON.stringify(value),
            is_error: !result.ok,
          },
        ],
      })
    }

    if (usage && (usage.input_tokens > 0 || usage.output_tokens > 0)) {
      yield baseEvent(args.input, {
        type: 'message.usage',
        messageId,
        usage: {
          inputTokens: usage.input_tokens ?? 0,
          outputTokens: usage.output_tokens ?? 0,
          cacheCreationTokens: usage.cache_creation_input_tokens ?? 0,
          cacheReadTokens: usage.cache_read_input_tokens ?? 0,
        },
      })
    }
    yield baseEvent(args.input, { type: 'message.end', messageId })
  }

  yield baseEvent(args.input, {
    type: 'run.usage',
    runId: args.input.runId,
    usage: { ...runUsage, model: args.modelId },
  })
}

function toAnthropicMessages(
  messages: ChatMessage[],
  supportsVision: boolean,
): Anthropic.MessageParam[] {
  const out: Anthropic.MessageParam[] = []
  for (const message of messages) {
    if (message.role === 'system') continue
    if (message.role === 'assistant') {
      out.push({
        role: 'assistant',
        content: toAnthropicAssistantContent(message),
      })
      continue
    }
    if (message.role === 'user') {
      out.push({
        role: 'user',
        content: toAnthropicUserContent(message.content, supportsVision),
      })
    }
  }
  return out
}

function toAnthropicAssistantContent(message: ChatMessage): Anthropic.MessageParam['content'] {
  const content: Anthropic.ContentBlockParam[] = []
  const text = extractOpenAITextContent(message.content)
  if (text) {
    content.push({ type: 'text', text })
  }
  if ('tool_calls' in message && message.tool_calls) {
    for (const toolCall of message.tool_calls) {
      if (toolCall.type !== 'function') continue
      content.push({
        type: 'tool_use',
        id: toolCall.id,
        name: toolCall.function.name,
        input: safeParseJson(toolCall.function.arguments),
      })
    }
  }
  return content.length > 0 ? content : ''
}

function toAnthropicUserContent(
  content: ChatMessage['content'],
  supportsVision: boolean,
): Anthropic.MessageParam['content'] {
  if (typeof content === 'string') return content
  const blocks: Anthropic.ContentBlockParam[] = []
  for (const part of content ?? []) {
    if (part.type === 'text') {
      blocks.push({ type: 'text', text: part.text })
      continue
    }
    if (!supportsVision || part.type !== 'image_url') continue
    const image = toAnthropicImageSource(part.image_url.url)
    if (image) blocks.push({ type: 'image', source: image })
  }
  return blocks.length > 0 ? blocks : ''
}

function extractOpenAITextContent(content: ChatMessage['content']): string {
  if (typeof content === 'string') return content
  const parts: string[] = []
  for (const block of content ?? []) {
    if (block.type === 'text') parts.push(block.text)
  }
  return parts.join('')
}

function toAnthropicImageSource(
  url: string,
): Anthropic.Base64ImageSource | Anthropic.URLImageSource | null {
  const trimmed = url.trim()
  if (/^https?:\/\//i.test(trimmed)) {
    return { type: 'url', url: trimmed }
  }
  const match = /^data:(image\/(?:jpeg|png|gif|webp));base64,(.+)$/i.exec(trimmed)
  if (!match) return null
  return {
    type: 'base64',
    media_type: match[1].toLowerCase() as Anthropic.Base64ImageSource['media_type'],
    data: match[2],
  }
}

function normalizeAnthropicAssistantContent(
  blocks: Anthropic.Message['content'],
): Anthropic.ContentBlockParam[] {
  const content: Anthropic.ContentBlockParam[] = []
  for (const block of blocks) {
    if (block.type === 'text') {
      content.push({ type: 'text', text: block.text })
      continue
    }
    if (block.type === 'thinking') {
      content.push({ type: 'thinking', thinking: block.thinking, signature: block.signature })
      continue
    }
    if (block.type === 'tool_use') {
      content.push({
        type: 'tool_use',
        id: block.id,
        name: block.name,
        input: block.input,
      })
    }
  }
  return content
}

function toAnthropicTool(
  tool: Extract<OpenAI.Chat.Completions.ChatCompletionTool, { type: 'function' }>,
): Anthropic.Tool {
  return {
    name: tool.function.name,
    description: tool.function.description,
    input_schema: tool.function.parameters as Anthropic.Tool.InputSchema,
  }
}

function isAnthropicToolUseBlock(
  block: Anthropic.Message['content'][number],
): block is Anthropic.ToolUseBlock {
  return block.type === 'tool_use'
}

function safeParseJson(value: string): unknown {
  try {
    return value ? JSON.parse(value) : {}
  } catch {
    return {}
  }
}

function buildAnthropicClient(apiKey: string | null, apiBaseUrl: string | null): Anthropic {
  const config = resolveCustomProviderClientConfig('anthropic', apiKey, apiBaseUrl)
  return config.baseURL
    ? new Anthropic({
        apiKey: null,
        authToken: config.apiKey,
        baseURL: config.baseURL,
        maxRetries: MAX_API_RETRIES,
      })
    : new Anthropic({
        apiKey: config.apiKey,
        maxRetries: MAX_API_RETRIES,
      })
}

function baseEvent<T extends Omit<StreamEvent, 'conversationId' | 'timestamp'>>(
  input: AdapterInput,
  body: T,
): StreamEvent {
  return {
    ...body,
    conversationId: input.conversationId,
    timestamp: Date.now(),
  } as StreamEvent
}
