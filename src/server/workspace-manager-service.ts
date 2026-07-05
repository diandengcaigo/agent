import { eq } from 'drizzle-orm'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { db, schema } from '@/db/client'
import { newWorkspaceId } from '@/server/ids'

// ─── Config ─────────────────────────────────────────────────

const WORKSPACES_BASE_DIR =
  process.env.AGENTHUB_DATA_DIR
    ? path.join(process.env.AGENTHUB_DATA_DIR, 'workspaces')
    : path.join(process.cwd(), '.agenthub-data', 'workspaces')

export interface CreateWorkspaceOptions {
  boundPath?: string
  mode?: 'sandbox' | 'local'
}

export interface WorkspaceInfo {
  id: string
  projectId: string
  rootPath: string
  mode: 'sandbox' | 'local'
  boundPath: string | null
  createdAt: number
}

// ─── Error ──────────────────────────────────────────────────

export class WorkspaceManagerServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'WORKSPACE_NOT_FOUND'
      | 'WORKSPACE_ALREADY_EXISTS'
      | 'WORKSPACE_CREATE_FAILED',
  ) {
    super(message)
    this.name = 'WorkspaceManagerServiceError'
  }
}

// ─── Service ────────────────────────────────────────────────

export async function createWorkspace(
  projectId: string,
  options?: CreateWorkspaceOptions,
): Promise<WorkspaceInfo> {
  const existing = db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, projectId))
    .get()

  if (existing) {
    throw new WorkspaceManagerServiceError(
      `Workspace already exists for project: ${projectId}`,
      'WORKSPACE_ALREADY_EXISTS',
    )
  }

  const now = Date.now()
  const id = newWorkspaceId()
  const mode = options?.mode ?? 'sandbox'
  const rootPath =
    options?.boundPath ?? path.join(WORKSPACES_BASE_DIR, id)

  // Create directory for sandbox workspaces
  if (mode === 'sandbox') {
    mkdirSync(rootPath, { recursive: true })
  }

  const ws = {
    id,
    conversationId: projectId,
    rootPath,
    mode,
    boundPath: options?.boundPath ?? null,
    createdAt: now,
  }

  await db.insert(schema.workspaces).values(ws)

  return {
    id: ws.id,
    projectId: ws.conversationId,
    rootPath: ws.rootPath,
    mode: ws.mode,
    boundPath: ws.boundPath,
    createdAt: ws.createdAt,
  }
}

export async function getWorkspace(id: string): Promise<WorkspaceInfo> {
  // First try by workspace ID
  let row = db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, id))
    .get()

  // If not found, try by project/conversation ID
  if (!row) {
    row = db
      .select()
      .from(schema.workspaces)
      .where(eq(schema.workspaces.conversationId, id))
      .get()
  }

  if (!row) {
    throw new WorkspaceManagerServiceError(
      `Workspace not found: ${id}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  return {
    id: row.id,
    projectId: row.conversationId,
    rootPath: row.rootPath,
    mode: row.mode,
    boundPath: row.boundPath,
    createdAt: row.createdAt,
  }
}

export async function listWorkspaces(): Promise<WorkspaceInfo[]> {
  const rows = db.select().from(schema.workspaces).all()

  return rows.map((row) => ({
    id: row.id,
    projectId: row.conversationId,
    rootPath: row.rootPath,
    mode: row.mode,
    boundPath: row.boundPath,
    createdAt: row.createdAt,
  }))
}

export async function updateWorkspaceStatus(
  id: string,
  updates: Partial<Pick<WorkspaceInfo, 'mode' | 'boundPath'>>,
): Promise<WorkspaceInfo> {
  const existing = db
    .select()
    .from(schema.workspaces)
    .where(eq(schema.workspaces.id, id))
    .get()

  if (!existing) {
    throw new WorkspaceManagerServiceError(
      `Workspace not found: ${id}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const setValues: Record<string, unknown> = {}
  if (updates.mode !== undefined) setValues.mode = updates.mode
  if (updates.boundPath !== undefined) setValues.boundPath = updates.boundPath

  await db
    .update(schema.workspaces)
    .set(setValues)
    .where(eq(schema.workspaces.id, id))
    .run()

  return getWorkspace(id)
}
