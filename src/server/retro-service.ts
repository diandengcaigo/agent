/**
 * Retro service — L3 Application Service for session retro generation.
 *
 * After a conversation run completes, generates a structured retro summary
 * and stores it in session_retros. Key lessons are also written to project_memories.
 */
import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { SessionRetroRow } from '@/db/schema'
import { eventBus } from './event-bus'
import { upsertMemory } from './project-memory-service'

/**
 * Generate a retro for a completed conversation run.
 * Called asynchronously — does not block the completion event.
 */
export async function generateRetro(
  conversation_id: string,
  project_id: string,
): Promise<SessionRetroRow> {
  // 1. Collect conversation data
  const messages = await db.query.messages.findMany({
    where: eq(schema.messages.conversation_id, conversation_id),
    orderBy: [desc(schema.messages.created_at)],
    limit: 50,
  })

  const artifacts = await db.query.artifacts.findMany({
    where: eq(schema.artifacts.conversation_id, conversation_id),
    orderBy: [desc(schema.artifacts.created_at)],
    limit: 20,
  })

  // 2. Extract key info (simple heuristic — full LLM-based retro in Phase 1.5)
  const artifactIds = artifacts.slice(0, 5).map((a) => a.id)
  const agentIds = [...new Set(messages.filter((m) => m.agent_id).map((m) => m.agent_id!))]

  // 3. Build summary from messages
  const lastAgentMessages = messages.filter((m) => m.role === 'agent').slice(0, 3)
  const summaryText = lastAgentMessages
    .flatMap((m) =>
      (m.parts as Array<{ type: string; content?: string }>)
        .filter((p) => p.type === 'text' && p.content)
        .map((p) => p.content!.slice(0, 100)),
    )
    .join(' | ')
    .slice(0, 300) || '(no agent output)'

  // 4. Try LLM-based retro (if available — gracefully fall back)
  let richSummary = summaryText
  try {
    richSummary = await generateRetroWithLLM(messages, project_id)
  } catch {
    // Fall back to heuristic summary
  }

  // 5. Persist
  const now = Date.now()
  const id = `sr_${Math.random().toString(36).slice(2, 10)}`

  await db.insert(schema.sessionRetros).values({
    id,
    conversation_id,
    project_id,
    summary: richSummary.slice(0, 500),
    key_decisions: [],
    artifact_ids: artifactIds,
    pitfalls: [],
    lessons_learned: [],
    agent_performance: {},
    created_at: now,
  })

  // 6. Write key lessons to project memory
  if (agentIds.length > 0) {
    void upsertMemory({
      project_id,
      type: 'fact',
      content: `会话结束时涉及 ${agentIds.length} 个 Agent: ${agentIds.join(', ')}。产出 ${artifactIds.length} 个产物。`,
      source: 'retro',
      source_session_id: conversation_id,
    }).catch(() => undefined)
  }

  // 7. Publish retro event
  eventBus.publish({
    type: 'retro.generated' as any, // TODO: add to StreamEvent types
    conversationId: conversation_id,
    timestamp: now,
    retroId: id,
  } as any)

  return (await db.query.sessionRetros.findFirst({
    where: eq(schema.sessionRetros.id, id),
  }))!
}

/**
 * Use LLM to generate a richer retro summary.
 * Falls back gracefully if no LLM is available.
 */
async function generateRetroWithLLM(
  messages: Array<{
    role: string
    parts: unknown
    agent_id?: string | null
  }>,
  project_id: string,
): Promise<string> {
  // Build a compact prompt
  const messageSnippets = messages
    .slice(0, 10)
    .map((m) => {
      const parts = m.parts as Array<{ type: string; content?: string }>
      const text = parts
        .filter((p) => p.type === 'text' && p.content)
        .map((p) => p.content!.slice(0, 80))
        .join(' ')
      return `[${m.role}] ${m.agent_id ? `(${m.agent_id}) ` : ''}${text || '(non-text)'}`
    })
    .join('\n')

  const prompt = `基于以下 AgentHub 会话的最近消息，生成一段不超过 300 字的结构化复盘摘要，包含：1)本会话完成了什么 2)关键决策 3)遇到的问题 4)经验教训。只返回摘要文本，不要额外解释。

会话消息:
${messageSnippets}`

  try {
    // Use a lightweight model for retro (same pattern as context compaction)
    const OpenAI = (await import('openai')).default
    const { resolveCustomProviderClientConfig } = await import('./adapters/custom-provider-client')

    const config = resolveCustomProviderClientConfig('deepseek', null, null)
    if (!config.apiKey && !process.env.DEEPSEEK_API_KEY) {
      return '(需要 DeepSeek API Key 来生成复盘)'
    }

    const client = new OpenAI({
      apiKey: config.apiKey || process.env.DEEPSEEK_API_KEY,
      baseURL: config.baseURL || 'https://api.deepseek.com',
      maxRetries: 1,
      timeout: 15_000,
    })

    const response = await client.chat.completions.create({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: '你是一个会话复盘助手。每次复盘不超过300字，用中文。' },
        { role: 'user', content: prompt },
      ],
      max_tokens: 300,
      temperature: 0.3,
    })

    return response.choices[0]?.message?.content?.slice(0, 500) ?? '(LLM 复盘生成失败)'
  } catch (err) {
    console.warn('[retro] LLM-based retro generation failed, using heuristic fallback', err)
    throw err // triggers fallback in caller
  }
}
