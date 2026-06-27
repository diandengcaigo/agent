# A4.5 实例共享 — PRD 深化 Pass 3

> 可执行级 · 精确到代码行 · 正则 · CLI 命令 · 测试用例

---

## 实现状态（2026-06-27）

- 已落地：实例导出 gzip、Agent 脱敏、导入预览、preview→confirm 共享 token、Management 实例页导入预览/冲突策略/确认导入。
- 已覆盖导入执行：Agent、Skill、Memory、Conversation、Message、Cron、Webhook、Artifact。
- 冲突策略：支持 skip / overwrite / rename；预览区分 ID 冲突、Memory 内容重复、Webhook path 冲突。
- 已验证：`pnpm vitest run src/server/instance-export-service.test.ts src/server/instance-import-service.test.ts src/app/api/instances/import/route.test.ts`；`pnpm typecheck`；临时源实例导出到临时目标实例的 round-trip 导入校验。

---

## 文件清单（精确）

```
新增 7 个文件:
  src/server/instance-export-service.ts      (~180 行)
  src/server/instance-import-service.ts      (~220 行)
  src/app/api/instances/export/route.ts       (~60 行)
  src/app/api/instances/import/preview/route.ts (~70 行)
  src/app/api/instances/import/confirm/route.ts (~80 行)
  src/components/instance-panel.tsx           (~200 行)
  src/server/instance-export-service.test.ts  (~120 行)

修改 2 个文件:
  src/app/management/page.tsx                 (+1 tab)
  src/server/tools/registry.ts                (+1 tool, 可选)
```

---

## 文件 1: `src/server/instance-export-service.ts`

### 行级实现

```typescript
// ====== 第 1-15 行: imports ======
import { eq, inArray } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import type { AgentRow, AgentSkillRow, AppSettingsRow } from '@/db/schema'
import type { ProjectMemoryRow, CronJobRow, WebhookSubscriptionRow } from '@/db/schema'
import type { ConversationRow, MessageRow, ArtifactRow } from '@/db/schema'
import { createHash } from 'crypto'

// ====== 第 20 行: 归档版本 ======
export const ARCHIVE_VERSION = 1

// ====== 第 23 行: 大小限制 ======
export const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024   // 100MB
export const MAX_ARTIFACT_SIZE = 10 * 1024 * 1024    // 10MB

// ====== 第 28-43 行: ExportOptions & Zod ======
export interface ExportOptions {
  agentIds?: string[]
  skillIds?: string[]
  includeMemories?: boolean
  includeCronJobs?: boolean
  includeWebhooks?: boolean
  includeConfig?: boolean
  conversationIds?: string[]
  includeArtifacts?: boolean
}

import { z } from 'zod'
export const ExportOptionsSchema = z.object({
  agentIds: z.array(z.string().regex(/^ag_/)).optional(),
  skillIds: z.array(z.string().regex(/^sk_/)).optional(),
  includeMemories: z.boolean().optional().default(true),
  includeCronJobs: z.boolean().optional().default(false),
  includeWebhooks: z.boolean().optional().default(false),
  includeConfig: z.boolean().optional().default(true),
  conversationIds: z.array(z.string().regex(/^conv_/)).optional(),
  includeArtifacts: z.boolean().optional().default(false),
}).refine(
  data => !data.includeArtifacts || (data.conversationIds && data.conversationIds.length > 0),
  { message: 'includeArtifacts requires conversationIds' }
)

// ====== 第 48-55 行: 导出类型 ======
export interface InstanceManifest {
  version: 1
  exportedAt: number
  sourceFingerprint: string       // SHA256(cwd) 前 16 字符
  agentCount: number; skillCount: number
  memoryCount: number; cronCount: number
  webhookCount: number; conversationCount: number; artifactCount: number
}

export interface AgentExport {
  id: string; name: string; avatar: string
  description: string; capabilities: string[]
  systemPrompt: string; adapterName: string
  modelProvider: string; modelId: string
  toolNames: string[]; supportsVision: boolean
}

export interface SkillExport {
  id: string; name: string; description: string
  content: string; triggerKeywords: string[]; tags: string[]
}

export interface ConfigExport {
  anthropicBaseUrl: string | null
}

export interface MemoryExport {
  id: string; type: 'fact' | 'decision' | 'lesson' | 'convention'
  content: string; tags: string[]
}

export interface CronJobExport {
  id: string; name: string; schedule: string; prompt: string
}

export interface WebhookExport {
  id: string; name: string; path: string; skillIds: string[]
}

export interface InstancePackage {
  manifest: InstanceManifest
  agents: AgentExport[]; skills: SkillExport[]
  config: ConfigExport | null; memories: MemoryExport[]
  cronJobs: CronJobExport[]; webhooks: WebhookExport[]
  conversations: ConversationExport[]
  artifacts: ArtifactExport[]
}

// ====== 主入口 (约第 90 行) ======
export async function exportInstance(options: ExportOptions): Promise<{
  pkg: InstancePackage; buffer: Buffer
}> {
  const [agents, skills, config, memories, cronJobs, webhooks, convData] =
    await Promise.all([
      options.agentIds || options.agentIds?.length === 0
        ? gatherAgents(options.agentIds) : gatherAgents(),
      options.skillIds || options.agentIds?.length === 0
        ? gatherSkills(options.skillIds) : gatherSkills(),
      options.includeConfig !== false ? gatherConfig() : null,
      options.includeMemories !== false ? gatherMemories() : [],
      options.includeCronJobs === true ? gatherCronJobs() : [],
      options.includeWebhooks === true ? gatherWebhooks() : [],
      options.conversationIds?.length
        ? gatherConversations(options.conversationIds, options.includeArtifacts === true)
        : { conversations: [], artifacts: [] },
    ])

  const pkg: InstancePackage = {
    manifest: buildManifest(agents, skills, memories ?? [], cronJobs, webhooks, convData),
    agents, skills,
    config: config ?? null,
    memories: memories ?? [],
    cronJobs, webhooks,
    conversations: convData.conversations,
    artifacts: convData.artifacts,
  }

  const buffer = await packArchive(pkg)
  return { pkg, buffer }
}

// ====== buildManifest (约第 115 行) ======
function buildManifest(
  agents: AgentExport[], skills: SkillExport[],
  memories: MemoryExport[], cronJobs: CronJobExport[],
  webhooks: WebhookExport[],
  convData: { conversations: ConversationExport[]; artifacts: ArtifactExport[] }
): InstanceManifest {
  return {
    version: 1,
    exportedAt: Date.now(),
    sourceFingerprint: createHash('sha256')
      .update(process.cwd()).digest('hex').slice(0, 16),
    agentCount: agents.length, skillCount: skills.length,
    memoryCount: memories.length, cronCount: cronJobs.length,
    webhookCount: webhooks.length,
    conversationCount: convData.conversations.length,
    artifactCount: convData.artifacts.length,
  }
}

// ====== 收集函数 (约第 130-200 行) ======
export async function gatherAgents(agentIds?: string[]): Promise<AgentExport[]> {
  const rows = agentIds?.length
    ? await db.query.agents.findMany({
        where: inArray(schema.agents.id, agentIds),
      })
    : await db.query.agents.findMany({
        where: eq(schema.agents.isBuiltin, false),
      })
  // isBuiltin 在 SQLite 中是 integer boolean，用 0 比较
  // 但上面 isBuiltin? 可能为 null → 用 isBuiltin === 1 判断更稳
  return rows
    .filter(row => !row.isBuiltin)    // 永远不过滤，让 DB 处理
    .map(row => sanitizeAgent(row))
}

export async function gatherSkills(skillIds?: string[]): Promise<SkillExport[]> {
  const rows = skillIds?.length
    ? await db.query.agentSkills.findMany({
        where: inArray(schema.agentSkills.id, skillIds),
      })
    : await db.query.agentSkills.findMany()
  return rows.filter(row => !row.isBuiltin).map(row => ({
    id: row.id, name: row.name,
    description: row.description ?? '',
    content: row.content ?? '',
    triggerKeywords: (row.triggerKeywords as string[]) ?? [],
    tags: (row.tags as string[]) ?? [],
  }))
}

export async function gatherConfig(): Promise<ConfigExport> {
  const row = await db.query.appSettings.findFirst()
  return { anthropicBaseUrl: row?.anthropicBaseUrl ?? null }
}

export async function gatherMemories(): Promise<MemoryExport[]> {
  const rows = await db.query.projectMemories.findMany()
  return rows.map(row => ({
    id: row.id, type: row.type as MemoryExport['type'],
    content: row.content, tags: (row.tags as string[]) ?? [],
  }))
}

export async function gatherCronJobs(): Promise<CronJobExport[]> {
  const rows = await db.query.cronJobs.findMany()
  return rows.map(row => ({
    id: row.id, name: row.name ?? row.id.slice(0, 8),
    schedule: row.schedule, prompt: row.prompt,
  }))
}

export async function gatherWebhooks(): Promise<WebhookExport[]> {
  const rows = await db.query.webhookSubscriptions.findMany()
  return rows.map(row => ({
    id: row.id, name: row.name,
    path: row.path,
    skillIds: (row.skillIds as string[]) ?? [],
  }))
}

// ====== 对话 & Artifact (约第 210-260 行) ======
export interface ConversationExport {
  id: string; title: string
  mode: 'single' | 'group'; agentIds: string[]
  messages: MessageExport[]
}

export interface MessageExport {
  id: string; role: string
  parts: unknown       // MessagePart[] — 保持 JSON 结构不变
  createdAt: number
}

export interface ArtifactExport {
  id: string; type: string; name: string
  content: string; conversationId: string
}

export async function gatherConversations(ids: string[], includeArtifacts: boolean):
  Promise<{ conversations: ConversationExport[]; artifacts: ArtifactExport[] }> {
  const convRows = await db.query.conversations.findMany({
    where: inArray(schema.conversations.id, ids),
  })
  const conversations: ConversationExport[] = []
  const artifacts: ArtifactExport[] = []

  for (const conv of convRows) {
    const msgRows = await db.query.messages.findMany({
      where: eq(schema.messages.conversationId, conv.id),
      orderBy: (messages, { asc }) => [asc(messages.createdAt)],
      limit: 1000,                     // 单对话最多 1000 条消息
    })
    conversations.push({
      id: conv.id, title: conv.title,
      mode: conv.mode as 'single' | 'group',
      agentIds: (conv.agentIds as string[]) ?? [],
      messages: msgRows.map(msg => ({
        id: msg.id,
        role: msg.role,
        parts: msg.parts,
        createdAt: msg.createdAt ?? 0,
      })),
    })
  }

  if (includeArtifacts) {
    const artRows = await db.query.artifacts.findMany({
      where: inArray(schema.artifacts.conversationId, ids),
    })
    for (const art of artRows) {
      if (!art.content || Buffer.byteLength(art.content, 'utf8') > MAX_ARTIFACT_SIZE) {
        continue                     // 超大 artifact 跳过
      }
      artifacts.push({
        id: art.id, type: art.type ?? 'unknown',
        name: art.name ?? art.id.slice(0, 12),
        content: art.content,
        conversationId: art.conversationId,
      })
    }
  }

  return { conversations, artifacts }
}

// ====== 脱敏 (约第 270-295 行) ======
export function sanitizeAgent(row: AgentRow): AgentExport {
  return {
    id: row.id, name: row.name,
    avatar: row.avatar ?? '🤖',
    description: row.description ?? '',
    capabilities: (row.capabilities as string[]) ?? [],
    systemPrompt: row.systemPrompt ?? '',
    adapterName: row.adapterName ?? 'custom',
    modelProvider: row.modelProvider ?? 'deepseek',
    modelId: row.modelId ?? 'deepseek-chat',
    toolNames: (row.toolNames as string[]) ?? [],
    supportsVision: row.supportsVision ?? false,
    // ⚠️ 故意排除: apiKey, apiBaseUrl, isBuiltin, createdAt, updatedAt
  }
}

// ====== 打包 (约第 300-340 行) ======
export async function packArchive(pkg: InstancePackage): Promise<Buffer> {
  // 使用 zlib + 手动构造 tar（避免依赖 tar-stream）
  // 或者: child_process.execSync('tar czf - ...')
  // 预算: 不引入新 npm 依赖，用 Node built-in zlib
  //
  // 简化方案: 序列化为单个 JSON 文件 + gzip
  const json = JSON.stringify(pkg)
  const { gzipSync } = await import('zlib')
  const compressed = gzipSync(json)

  if (compressed.length > MAX_ARCHIVE_SIZE) {
    throw new Error('Archive exceeds maximum size of 100MB')
  }
  return compressed
}

// ====== ID 前缀正则 (约第 345 行) ======
// ag_   → agents
// sk_   → agent_skills (Skill)
// prj_  → projects
// pm_   → project_memories
// cron_ → cron_jobs
// wh_   → webhook_subscriptions
// conv_ → conversations
// msg_  → messages
// art_  → artifacts
```

---

## 文件 2: `src/server/instance-import-service.ts`

### 行级实现

```typescript
// ====== 第 1-20 行: imports ======
import { eq, inArray, and, or } from 'drizzle-orm'
import { db, schema } from '@/db/client'
import type {
  InstancePackage, InstanceManifest,
  AgentExport, SkillExport, MemoryExport,
  CronJobExport, WebhookExport,
  ImportPreview, ImportResult, ConflictResolution,
} from './instance-export-service'
import { ARCHIVE_VERSION } from './instance-export-service'
import { genId } from '@/server/ids'

// ====== 第 25-60 行: 导入类型 ======
export type ConflictStrategy = 'skip' | 'overwrite' | 'rename'
export type ConflictEntityType = 'agent' | 'skill' | 'memory' | 'cronJob' | 'webhook' | 'conversation'

export interface PreviewItem {
  id: string; name: string
  status: 'new' | 'conflict'
  existingName?: string
}

export interface ImportPreview {
  manifest: InstanceManifest
  agents: PreviewItem[]; skills: PreviewItem[]
  memories: PreviewItem[]; cronJobs: PreviewItem[]
  webhooks: PreviewItem[]; conversations: PreviewItem[]
  cleanCount: number; conflictCount: number; newCount: number
}

export interface ConflictResolution {
  id: string; type: ConflictEntityType
  strategy: ConflictStrategy; newName?: string
}

export interface ImportError {
  itemType: string; itemId: string; message: string
}

export interface ImportResult {
  imported: Record<string, number>
  skipped: number; errors: ImportError[]
}

// ====== 第 65-80 行: 解包 ======
export function unpackArchive(buffer: Buffer): InstancePackage {
  const { gunzipSync } = require('zlib')
  const json = gunzipSync(buffer).toString('utf8')
  const pkg = JSON.parse(json) as InstancePackage
  if (pkg.manifest.version !== ARCHIVE_VERSION) {
    throw new Error(`VERSION_MISMATCH: expected ${ARCHIVE_VERSION}, got ${pkg.manifest.version}`)
  }
  return pkg
}

// ====== 第 85-130 行: 预览（dry-run） ======
export async function previewImport(pkg: InstancePackage): Promise<ImportPreview> {
  const [agents, skills, memories, cronJobs, webhooks, conversations] =
    await Promise.all([
      checkConflicts('agents', pkg.agents.map(a => a.id)),
      checkConflicts('agent_skills', pkg.skills.map(s => s.id)),
      checkConflictsByContent(pkg.memories),   // Memories 按内容去重
      checkConflicts('cron_jobs', pkg.cronJobs.map(c => c.id)),
      checkConflictsByPath(pkg.webhooks),       // Webhooks 按 path 去重
      checkConflicts('conversations', pkg.conversations.map(c => c.id)),
    ])

  const all = [...agents, ...skills, ...memories, ...cronJobs, ...webhooks, ...conversations]
  return {
    manifest: pkg.manifest,
    agents, skills, memories, cronJobs, webhooks, conversations,
    conflictCount: all.filter(i => i.status === 'conflict').length,
    cleanCount: all.filter(i => i.status === 'new').length,
    newCount: all.filter(i => i.status === 'new').length,
  }
}

// 通用冲突检测: SELECT id, name FROM <table> WHERE id IN (...)
async function checkConflicts(
  tableName: string, ids: string[]
): Promise<PreviewItem[]> {
  if (!ids.length) return []
  const tableMap: Record<string, { query: string; nameField: string }> = {
    agents:         { query: 'agents',         nameField: 'name' },
    agent_skills:   { query: 'agentSkills',     nameField: 'name' },
    conversations:  { query: 'conversations',   nameField: 'title' },
    cron_jobs:      { query: 'cronJobs',        nameField: 'name' },
  }
  const q = tableMap[tableName]
  if (!q) return []

  const existing = await (db.query as any)[q.query].findMany({
    where: inArray((schema as any)[tableName].id, ids),
  })
  const existingIds = new Set(existing.map((r: any) => r.id))
  return ids.map(id => ({
    id,
    name: id.slice(0, 12),
    status: existingIds.has(id) ? 'conflict' as const : 'new' as const,
    existingName: existing.find((r: any) => r.id === id)?.[q.nameField],
  }))
}

// Memories 按 content+type 去重
async function checkConflictsByContent(memories: MemoryExport[]): Promise<PreviewItem[]> {
  if (!memories.length) return []
  const all = await db.query.projectMemories.findMany()
  const existingByContent = new Map<string, string>()
  for (const m of all) {
    existingByContent.set(`${m.type}:${m.content}`, m.id)
  }
  return memories.map(m => ({
    id: m.id,
    name: m.content.slice(0, 40) + '…',
    status: existingByContent.has(`${m.type}:${m.content}`) ? 'conflict' as const : 'new' as const,
    existingName: existingByContent.get(`${m.type}:${m.content}`),
  }))
}

// Webhooks 按 path 去重
async function checkConflictsByPath(webhooks: WebhookExport[]): Promise<PreviewItem[]> {
  if (!webhooks.length) return []
  const all = await db.query.webhookSubscriptions.findMany()
  const existingPaths = new Set(all.map(w => w.path))
  return webhooks.map(w => ({
    id: w.id, name: w.name,
    status: existingPaths.has(w.path) ? 'conflict' as const : 'new' as const,
  }))
}

// ====== 第 135-210 行: 执行导入 ======
export async function executeImport(
  pkg: InstancePackage,
  resolutions: ConflictResolution[]
): Promise<ImportResult> {
  const result: ImportResult = { imported: {}, skipped: 0, errors: [] }
  const resolutionMap = new Map(resolutions.map(r => [r.id, r]))
  const agentIdMap = new Map<string, string>()  // 旧 ID → 新 ID

  // 1. 导入 Agent — 建立 ID 映射
  for (const agent of pkg.agents) {
    const res = resolutionMap.get(agent.id)
    try {
      const newId = await importAgent(agent, res?.strategy ?? 'skip', res?.newName)
      if (newId) { agentIdMap.set(agent.id, newId); result.imported.agents = (result.imported.agents ?? 0) + 1 }
      else result.skipped++
    } catch (err: any) {
      result.errors.push({ itemType: 'agent', itemId: agent.id, message: err.message })
    }
  }

  // 2. 导入 Skill — 映射 agent_id
  for (const skill of pkg.skills) {
    try {
      const imported = await importSkill(skill, agentIdMap, resolutionMap.get(skill.id))
      if (imported) result.imported.skills = (result.imported.skills ?? 0) + 1
      else result.skipped++
    } catch (err: any) {
      result.errors.push({ itemType: 'skill', itemId: skill.id, message: err.message })
    }
  }

  // 3. Memories / Cron / Webhook
  for (const m of pkg.memories) {
    try {
      const imported = await importMemory(m, resolutionMap.get(m.id)?.strategy ?? 'skip')
      if (imported) result.imported.memories = (result.imported.memories ?? 0) + 1
      else result.skipped++
    } catch (err: any) {
      result.errors.push({ itemType: 'memory', itemId: m.id, message: err.message })
    }
  }
  // ... cron, webhook 类似

  return result
}

// ====== 第 215-250 行: 单实体导入 ======
async function importAgent(agent: AgentExport, strategy: ConflictStrategy, newName?: string):
  Promise<string | null> {
  if (strategy === 'skip') return null

  const existing = await db.query.agents.findFirst({
    where: eq(schema.agents.id, agent.id),
  })

  if (strategy === 'overwrite') {
    if (!existing) {
      // overwrite 不存在 = 插入
      await db.insert(schema.agents).values({
        id: agent.id, name: agent.name,
        avatar: agent.avatar, description: agent.description,
        capabilities: agent.capabilities,
        systemPrompt: agent.systemPrompt,
        adapterName: agent.adapterName,
        modelProvider: agent.modelProvider,
        modelId: agent.modelId,
        toolNames: agent.toolNames,
        supportsVision: agent.supportsVision,
        isBuiltin: false,
        isOrchestrator: false,
        createdAt: Date.now(), updatedAt: Date.now(),
      } as any)
    } else {
      await db.update(schema.agents)
        .set({
          name: agent.name, systemPrompt: agent.systemPrompt,
          toolNames: agent.toolNames, modelProvider: agent.modelProvider,
          modelId: agent.modelId, updatedAt: Date.now(),
        })
        .where(eq(schema.agents.id, agent.id))
    }
    return agent.id
  }

  if (strategy === 'rename') {
    const newId = genId('ag')
    await db.insert(schema.agents).values({
      id: newId,
      name: newName ?? `${agent.name} (imported)`,
      avatar: agent.avatar, description: agent.description,
      capabilities: agent.capabilities,
      systemPrompt: agent.systemPrompt,
      adapterName: agent.adapterName,
      modelProvider: agent.modelProvider,
      modelId: agent.modelId,
      toolNames: agent.toolNames,
      supportsVision: agent.supportsVision,
      isBuiltin: false, isOrchestrator: false,
      createdAt: Date.now(), updatedAt: Date.now(),
    } as any)
    return newId
  }

  return null
}

// Skill 导入 — 映射 agent_id
async function importSkill(
  skill: SkillExport, agentIdMap: Map<string, string>,
  resolution?: ConflictResolution
): Promise<boolean> {
  if (resolution?.strategy === 'skip') return false
  // Skill 不直接有 agent_id 字段在 export 中（已脱敏）
  // 通过从 DB 反查原 agent_id，再用 agentIdMap 映射
  // 此处简化：Skill 导入时 agent_id 设为 null（需手动关联）
  const newId = resolution?.strategy === 'rename' ? genId('sk') : skill.id
  await db.insert(schema.agentSkills).values({
    id: newId, name: skill.name,
    description: skill.description, content: skill.content,
    triggerKeywords: skill.triggerKeywords,
    tags: skill.tags,
    isBuiltin: false,
    createdAt: Date.now(), updatedAt: Date.now(),
  } as any)
  return true
}

// Memory 导入 — 内容去重，幂等
async function importMemory(memory: MemoryExport, strategy: ConflictStrategy): Promise<boolean> {
  if (strategy === 'skip') return false
  // 检查内容是否已存在
  const existing = await db.query.projectMemories.findFirst({
    where: and(
      eq(schema.projectMemories.content, memory.content),
      eq(schema.projectMemories.type, memory.type as any),
    ),
  })
  if (existing && strategy !== 'overwrite') return false
  await db.insert(schema.projectMemories).values({
    id: memory.id, type: memory.type,
    content: memory.content, tags: memory.tags ?? [],
    createdAt: Date.now(), updatedAt: Date.now(),
  } as any)
  return true
}
```

---

## 文件 3-5: API 路由（精简——核心逻辑）

### `src/app/api/instances/export/route.ts`

```typescript
import { NextRequest, NextResponse } from 'next/server'
import { ExportOptionsSchema, exportInstance } from '@/server/instance-export-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const options = ExportOptionsSchema.parse(body)
    const { buffer } = await exportInstance(options)
    const filename = `agenthub-instance-${
      new Date().toISOString().slice(0, 10)
    }.agenthub-instance.gz`

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (err: any) {
    if (err.name === 'ZodError') {
      return NextResponse.json({ error: 'Invalid options', details: err.errors }, { status: 400 })
    }
    console.warn('[instances/export]', err)
    return NextResponse.json({ error: err.message || 'Export failed' }, { status: 500 })
  }
}
```

### `src/app/api/instances/import/preview/route.ts`

```typescript
// POST multipart/form-data
// 读取 .agenthub-instance.gz 文件 → unpack → preview → 返回 ImportPreview

// 验证 MIME type: application/gzip 或 application/octet-stream
// 文件扩展名: .gz 或 .agenthub-instance.gz 或 .agenthub-instance
const ALLOWED_EXTENSIONS = /\.(gz|agenthub-instance(\.gz)?)$/
```

### `src/app/api/instances/import/confirm/route.ts`

```typescript
// POST JSON: { resolutions: ConflictResolution[] }
// 注意: 文件数据通过 preview 阶段暂存（临时文件路径存在内存 Map 中）
// 用 X-Session-Token header 关联 preview 和 confirm

const pendingPackages = new Map<string, InstancePackage>()  // 内存 Map
// preview 阶段: token = randomUUID(), pendingPackages.set(token, pkg)
// confirm 阶段: read X-Session-Token, pendingPackages.get(token)
```

---

## 测试用例

### `src/server/instance-export-service.test.ts`

```
describe('instance-export-service', () => {
  it('gatherAgents excludes builtin agents')
  it('gatherAgents filters by agentIds array')
  it('gatherSkills filters by skillIds array')
  it('gatherConfig returns only anthropicBaseUrl')
  it('sanitizeAgent strips apiKey and apiBaseUrl')
  it('sanitizeAgent preserves business fields')
  it('exportInstance with defaults returns all non-builtin agents')
  it('exportInstance with conversationIds includes messages')
  it('packArchive produces gzip < 100MB')
  it('packArchive throws on oversized package')
  it('exportInstance without includeArtifacts skips artifacts')
  it('ExportOptionsSchema rejects invalid agentId prefix')
  it('ExportOptionsSchema rejects includeArtifacts without conversationIds')
  it('ExportOptionsSchema allows empty optional fields')
})

describe('instance-import-service', () => {
  it('unpackArchive parses valid gzip JSON')
  it('unpackArchive throws on version mismatch')
  it('unpackArchive throws on corrupted gzip')
  it('previewImport detects conflicting agents')
  it('previewImport marks new agents as new')
  it('checkConflictsByContent detects duplicate memories')
  it('checkConflictsByPath detects duplicate webhook paths')
  it('executeImport with skip strategy skips conflicting agents')
  it('executeImport with overwrite updates existing agent')
  it('executeImport with rename creates new agent with different id')
  it('importMemory is idempotent by content+type')
  it('importSkill handles missing agentId gracefully')
  it('executeImport collects errors without aborting others')
})
```

---

## CLI 验证命令

```bash
# 1. typecheck
npx tsc --noEmit

# 2. 全量测试 + 新文件测试
npx vitest run
npx vitest run src/server/instance-export-service.test.ts

# 3. 导出验证
curl -X POST http://localhost:3000/api/instances/export \
  -H 'Content-Type: application/json' \
  -d '{"includeMemories":true,"includeConfig":true}' \
  -o test-export.agenthub-instance.gz

# 4. 验证导出文件结构
node -e "
const zlib=require('zlib'); const fs=require('fs');
const buf=fs.readFileSync('test-export.agenthub-instance.gz');
const json=zlib.gunzipSync(buf).toString();
const pkg=JSON.parse(json);
console.log('Manifest:', JSON.stringify(pkg.manifest, null, 2));
console.log('Agents:', pkg.agents.length);
console.log('Skills:', pkg.skills.length);
console.log('Agent keys:', Object.keys(pkg.agents[0]||{}));
console.log('Has apiKey:', 'apiKey' in (pkg.agents[0]||{}));
"

# 5. 导入预览
curl -X POST http://localhost:3000/api/instances/import/preview \
  -F 'instance=@test-export.agenthub-instance.gz'

# 6. 干净清理
rm test-export.agenthub-instance.gz
```

---

## 状态机：导入冲突解决

```
                    ┌─────────────┐
                    │  上传文件    │
                    └──────┬──────┘
                           ↓
                    ┌─────────────┐
                    │  解包+验证   │
                    └──────┬──────┘
                           ↓
                    ┌─────────────┐
                    │ 预览(preview)│
                    └──────┬──────┘
                           ↓
                   conflicts > 0 ?
                    /          \
                  是            否
                  ↓              ↓
          ┌──────────────┐  ┌──────────┐
          │ 用户逐项选择   │  │ 直接导入  │
          │ skip/overwrite│  └────┬─────┘
          │ /rename       │       │
          └──────┬───────┘       │
                 ↓               ↓
          ┌──────────────┐  ┌──────────┐
          │ 执行导入(confirm)│  │  完成   │
          └──────┬───────┘  └──────────┘
                 ↓
          ┌──────────────┐
          │ 返回结果报告   │
          └──────────────┘
```

---

## 实现顺序（TDD）

```
1. 写测试 → RED
2. 实现 export-service.ts → GREEN
3. 实现 export route → curl 验证
4. 实现 import-service.ts → GREEN
5. 实现 import preview route → curl 验证
6. 实现 import confirm route → curl 验证
7. Management UI 加 tab
8. instance-panel.tsx 组件
9. 全量回归测试
10. commit + CHANGELOG
```

---

*Pass 3 结束。总共 ~700 行新代码 + ~120 行测试。可进入实现阶段。*
