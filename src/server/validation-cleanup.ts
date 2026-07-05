import Database from 'better-sqlite3'
import { existsSync, rmSync } from 'node:fs'
import path from 'node:path'

import { bootstrapDatabase } from '@/db/bootstrap'

import { isPathWithin } from './workspace-utils'

const DEFAULT_CONVERSATION_TITLE_PREFIXES = [
  'Real Agent Handoff Smoke',
  'Real Missing Capability',
  'Real Missing Tool',
  'Real Provider Smoke',
]

const DEFAULT_AGENT_ID_PREFIXES = ['ag_smoke_', 'ag_validation_', 'ag_real_smoke_']
const DEFAULT_AGENT_NAME_PREFIXES = ['Smoke ', 'Validation Smoke ', 'Real Smoke ']

interface ValidationCleanupOptions {
  dataDir?: string
  dbPath?: string
  apply?: boolean
  conversationTitlePrefixes?: string[]
  agentIdPrefixes?: string[]
  agentNamePrefixes?: string[]
}

export interface ValidationCleanupConversation {
  id: string
  title: string
}

export interface ValidationCleanupAgent {
  id: string
  name: string
}

export interface ValidationCleanupDirectory {
  path: string
  reason: 'sandbox_workspace' | 'local_deployment'
}

export interface ValidationCleanupPlan {
  dataDir: string
  dbPath: string
  conversations: ValidationCleanupConversation[]
  agents: ValidationCleanupAgent[]
  directories: ValidationCleanupDirectory[]
}

export interface ValidationCleanupResult extends ValidationCleanupPlan {
  applied: boolean
  deletedConversations: number
  deletedAgents: number
  deletedDirectories: number
}

interface WorkspaceRow {
  conversation_id: string
  root_path: string
  mode: string
}

interface MessageRow {
  parts: string
}

interface AgentRow {
  id: string
  name: string
}

export function runValidationCleanup(
  options: ValidationCleanupOptions = {},
): ValidationCleanupResult {
  const dataDir = resolveDataDir(options.dataDir)
  const dbPath = options.dbPath ?? path.join(dataDir, 'agenthub.db')
  const dbExisted = existsSync(dbPath)
  const sqlite = new Database(dbPath, { fileMustExist: false })
  sqlite.pragma('foreign_keys = ON')

  try {
    if (!dbExisted) {
      bootstrapDatabase(sqlite)
    }

    const plan = buildValidationCleanupPlan(sqlite, {
      ...options,
      dataDir,
      dbPath,
    })

    if (!options.apply) {
      return {
        ...plan,
        applied: false,
        deletedConversations: 0,
        deletedAgents: 0,
        deletedDirectories: 0,
      }
    }

    const deletedConversations = deleteConversations(sqlite, plan.conversations.map((item) => item.id))
    const deletedAgents = deleteAgents(sqlite, plan.agents.map((item) => item.id))
    const deletedDirectories = deleteDirectories(plan.directories)

    return {
      ...plan,
      applied: true,
      deletedConversations,
      deletedAgents,
      deletedDirectories,
    }
  } finally {
    sqlite.close()
  }
}

export function buildValidationCleanupPlan(
  sqlite: Database.Database,
  options: ValidationCleanupOptions = {},
): ValidationCleanupPlan {
  const dataDir = resolveDataDir(options.dataDir)
  const dbPath = options.dbPath ?? path.join(dataDir, 'agenthub.db')
  const conversations = findValidationConversations(
    sqlite,
    options.conversationTitlePrefixes ?? DEFAULT_CONVERSATION_TITLE_PREFIXES,
  )
  const conversationIds = conversations.map((item) => item.id)
  const directories = [
    ...findSandboxWorkspaceDirectories(sqlite, dataDir, conversationIds),
    ...findDeploymentDirectories(sqlite, dataDir, conversationIds),
  ]
  const agents = findValidationAgents(sqlite, {
    agentIdPrefixes: options.agentIdPrefixes ?? DEFAULT_AGENT_ID_PREFIXES,
    agentNamePrefixes: options.agentNamePrefixes ?? DEFAULT_AGENT_NAME_PREFIXES,
    ignoredConversationIds: conversationIds,
  })

  return {
    dataDir,
    dbPath,
    conversations,
    agents,
    directories: uniqueDirectories(directories),
  }
}

function resolveDataDir(dataDir: string | undefined): string {
  return path.resolve(
    dataDir ?? process.env.AGENTHUB_DATA_DIR ?? path.join(process.cwd(), '.agenthub-data'),
  )
}

function findValidationConversations(
  sqlite: Database.Database,
  prefixes: string[],
): ValidationCleanupConversation[] {
  const normalized = prefixes.map((item) => item.trim()).filter(Boolean)
  if (normalized.length === 0) return []

  const clauses = normalized.map((_, index) => `title LIKE @p${index} ESCAPE '\\'`).join(' OR ')
  const params = Object.fromEntries(
    normalized.map((prefix, index) => [`p${index}`, `${escapeLike(prefix)}%`]),
  )
  return sqlite
    .prepare(`SELECT id, title FROM conversations WHERE ${clauses} ORDER BY updated_at DESC, id ASC`)
    .all(params) as ValidationCleanupConversation[]
}

function findSandboxWorkspaceDirectories(
  sqlite: Database.Database,
  dataDir: string,
  conversationIds: string[],
): ValidationCleanupDirectory[] {
  if (conversationIds.length === 0) return []
  const rows = queryByIds<WorkspaceRow>(
    sqlite,
    'SELECT conversation_id, root_path, mode FROM workspaces WHERE conversation_id IN',
    conversationIds,
  )
  const workspacesRoot = path.join(dataDir, 'workspaces')
  return rows.flatMap((row) => {
    const rootPath = path.resolve(row.root_path)
    if (row.mode !== 'sandbox') return []
    if (!isPathWithin(rootPath, workspacesRoot)) return []
    return [{ path: rootPath, reason: 'sandbox_workspace' as const }]
  })
}

function findDeploymentDirectories(
  sqlite: Database.Database,
  dataDir: string,
  conversationIds: string[],
): ValidationCleanupDirectory[] {
  if (conversationIds.length === 0) return []
  const rows = queryByIds<MessageRow>(
    sqlite,
    'SELECT parts FROM messages WHERE conversation_id IN',
    conversationIds,
  )
  const deploymentsRoot = path.join(dataDir, 'deployments')
  const dirs: ValidationCleanupDirectory[] = []
  for (const row of rows) {
    for (const deploymentId of extractDeploymentIds(row.parts)) {
      const target = path.resolve(deploymentsRoot, deploymentId)
      if (isPathWithin(target, deploymentsRoot)) {
        dirs.push({ path: target, reason: 'local_deployment' })
      }
    }
  }
  return dirs
}

function findValidationAgents(
  sqlite: Database.Database,
  options: {
    agentIdPrefixes: string[]
    agentNamePrefixes: string[]
    ignoredConversationIds: string[]
  },
): ValidationCleanupAgent[] {
  const idPrefixes = options.agentIdPrefixes.map((item) => item.trim()).filter(Boolean)
  const namePrefixes = options.agentNamePrefixes.map((item) => item.trim()).filter(Boolean)
  if (idPrefixes.length === 0 && namePrefixes.length === 0) return []

  const clauses = [
    ...idPrefixes.map((_, index) => `id LIKE @id${index} ESCAPE '\\'`),
    ...namePrefixes.map((_, index) => `name LIKE @name${index} ESCAPE '\\'`),
  ].join(' OR ')
  const params = {
    ...Object.fromEntries(idPrefixes.map((prefix, index) => [`id${index}`, `${escapeLike(prefix)}%`])),
    ...Object.fromEntries(namePrefixes.map((prefix, index) => [`name${index}`, `${escapeLike(prefix)}%`])),
  }
  const candidates = sqlite
    .prepare(`SELECT id, name FROM agents WHERE is_builtin = 0 AND (${clauses}) ORDER BY created_at DESC, id ASC`)
    .all(params) as AgentRow[]

  return candidates.filter((agent) =>
    isAgentUnreferencedOutsideIgnoredConversations(sqlite, agent.id, options.ignoredConversationIds),
  )
}

function isAgentUnreferencedOutsideIgnoredConversations(
  sqlite: Database.Database,
  agentId: string,
  ignoredConversationIds: string[],
): boolean {
  const ignored = new Set(ignoredConversationIds)
  const conversationRows = sqlite
    .prepare('SELECT id, agent_ids FROM conversations')
    .all() as { id: string; agent_ids: string }[]
  for (const row of conversationRows) {
    if (ignored.has(row.id)) continue
    const agentIds = parseJsonArray(row.agent_ids)
    if (agentIds.includes(agentId)) return false
  }

  const referenceChecks = [
    ['messages', 'agent_id'],
    ['artifacts', 'created_by_agent_id'],
    ['agent_runs', 'agent_id'],
    ['dispatch_tasks', 'agent_id'],
    ['task_events', 'agent_id'],
    ['pending_handoffs', 'from_agent_id'],
    ['pending_handoffs', 'suggested_to_agent_id'],
    ['pending_handoffs', 'resolved_to_agent_id'],
  ] as const

  for (const [table, column] of referenceChecks) {
    const sql = ignoredConversationIds.length > 0
      ? `SELECT 1 FROM ${table} WHERE ${column} = ? AND conversation_id NOT IN (${placeholders(ignoredConversationIds.length)}) LIMIT 1`
      : `SELECT 1 FROM ${table} WHERE ${column} = ? LIMIT 1`
    const row = sqlite.prepare(sql).get(agentId, ...ignoredConversationIds)
    if (row) return false
  }

  return true
}

function deleteConversations(sqlite: Database.Database, conversationIds: string[]): number {
  if (conversationIds.length === 0) return 0
  const info = sqlite
    .prepare(`DELETE FROM conversations WHERE id IN (${placeholders(conversationIds.length)})`)
    .run(...conversationIds)
  return info.changes
}

function deleteAgents(sqlite: Database.Database, agentIds: string[]): number {
  if (agentIds.length === 0) return 0
  const info = sqlite
    .prepare(`DELETE FROM agents WHERE is_builtin = 0 AND id IN (${placeholders(agentIds.length)})`)
    .run(...agentIds)
  return info.changes
}

function deleteDirectories(directories: ValidationCleanupDirectory[]): number {
  let deleted = 0
  for (const entry of directories) {
    if (!existsSync(entry.path)) continue
    rmSync(entry.path, { recursive: true, force: true })
    deleted += 1
  }
  return deleted
}

function queryByIds<T>(
  sqlite: Database.Database,
  prefix: string,
  ids: string[],
): T[] {
  return sqlite.prepare(`${prefix} (${placeholders(ids.length)})`).all(...ids) as T[]
}

function extractDeploymentIds(rawParts: string): string[] {
  const out = new Set<string>()
  let parsed: unknown
  try {
    parsed = JSON.parse(rawParts)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  for (const part of parsed) {
    if (!part || typeof part !== 'object') continue
    const obj = part as Record<string, unknown>
    if (obj.type !== 'deploy_status') continue
    const deployment = obj.deployment
    if (!deployment || typeof deployment !== 'object') continue
    const id = (deployment as Record<string, unknown>).id
    if (typeof id === 'string' && /^dep_[0-9A-Za-z]+$/.test(id)) out.add(id)
  }
  return [...out]
}

function uniqueDirectories(directories: ValidationCleanupDirectory[]): ValidationCleanupDirectory[] {
  const seen = new Set<string>()
  const out: ValidationCleanupDirectory[] = []
  for (const entry of directories) {
    const key = path.resolve(entry.path).toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ ...entry, path: path.resolve(entry.path) })
  }
  return out
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ')
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}
