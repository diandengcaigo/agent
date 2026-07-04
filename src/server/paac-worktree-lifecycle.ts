import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'

import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AppError } from './app-error'
import { getProject } from './project-service'
import { getEffectiveCwd, isPathWithin } from './workspace-utils'

export interface PaacWorktreeInfo {
  path: string
  branch: string | null
  head: string | null
  detached: boolean
  locked: boolean
  prunable: boolean
}

export interface PaacWorktreeLifecycleSummary {
  projectId: string
  projectName: string | null
  repoRoot: string | null
  workspacePath: string | null
  currentBranch: string | null
  detachedHead: boolean
  isGitRepo: boolean
  worktreeCount: number
  worktrees: PaacWorktreeInfo[]
  status: 'pass' | 'warn'
  current: string
  controls: string[]
  evidence: string[]
}

export interface CreatePaacWorktreeInput {
  projectId: string
  branchName: string
  startPoint?: string
  worktreePath?: string
}

export interface RemovePaacWorktreeInput {
  projectId: string
  worktreePath: string
  force?: boolean
}

export interface PaacWorktreeLifecycleResult {
  summary: PaacWorktreeLifecycleSummary
  createdWorktree?: PaacWorktreeInfo | null
  removedWorktree?: string | null
}

export class PaacWorktreeLifecycleError extends AppError {}

const SOURCE_FILES = {
  workspaceManager: 'src/server/paac-workspace-manager.ts',
  workspaceManagerRoute: 'src/app/api/paac/workspaces/route.ts',
  worktreeLifecycle: 'src/server/paac-worktree-lifecycle.ts',
  worktreeRoute: 'src/app/api/paac/worktrees/route.ts',
  workspaceUtils: 'src/server/workspace-utils.ts',
}

export async function getPaacWorktreeLifecycleSummary(projectId: string): Promise<PaacWorktreeLifecycleSummary> {
  const project = await requireProject(projectId)
  const workspace = await getProjectWorkspace(project.id)
  const repoRoot = workspace ? getEffectiveCwd(workspace) : null

  if (!repoRoot || !existsSync(repoRoot)) {
    return {
      projectId,
      projectName: project.name,
      repoRoot,
      workspacePath: workspace ? getEffectiveCwd(workspace) : null,
      currentBranch: null,
      detachedHead: false,
      isGitRepo: false,
      worktreeCount: 0,
      worktrees: [],
      status: 'warn',
      current: workspace
        ? 'Workspace exists, but it is not a git repository yet.'
        : 'Project has no bound workspace for git worktree lifecycle.',
      controls: [
        'Bind the project to a workspace before managing worktrees.',
        'Use a git-backed workspace root for worktree lifecycle.',
        'Create a worktree branch before routing the task to the worker.',
      ],
      evidence: [
        SOURCE_FILES.workspaceManager,
        SOURCE_FILES.workspaceManagerRoute,
        SOURCE_FILES.workspaceUtils,
        SOURCE_FILES.worktreeLifecycle,
        SOURCE_FILES.worktreeRoute,
      ],
    }
  }

  try {
    const worktrees = parseWorktreeList(runGit(repoRoot, ['worktree', 'list', '--porcelain']))
    const branch = safeTrim(runGit(repoRoot, ['branch', '--show-current'])) || null
    return {
      projectId,
      projectName: project.name,
      repoRoot,
      workspacePath: workspace ? getEffectiveCwd(workspace) : null,
      currentBranch: branch,
      detachedHead: branch === null,
      isGitRepo: true,
      worktreeCount: worktrees.length,
      worktrees,
      status: worktrees.length > 0 ? 'pass' : 'warn',
      current:
        worktrees.length > 0
          ? `Git worktree lifecycle visible at ${repoRoot}.`
          : 'Git repository is present, but no worktrees are registered yet.',
      controls: [
        'Create a dedicated worktree per task branch.',
        'Keep the workspace root as the git anchor for branch lifecycle.',
        'Remove stale worktrees after merge or abandonment.',
      ],
      evidence: [
        SOURCE_FILES.workspaceManager,
        SOURCE_FILES.workspaceManagerRoute,
        SOURCE_FILES.workspaceUtils,
        SOURCE_FILES.worktreeLifecycle,
        SOURCE_FILES.worktreeRoute,
      ],
    }
  } catch (error) {
    if (error instanceof PaacWorktreeLifecycleError) {
      throw error
    }
    return {
      projectId,
      projectName: project.name,
      repoRoot,
      workspacePath: workspace ? getEffectiveCwd(workspace) : null,
      currentBranch: null,
      detachedHead: false,
      isGitRepo: false,
      worktreeCount: 0,
      worktrees: [],
      status: 'warn',
      current: 'Workspace is present, but git worktree introspection failed.',
      controls: [
        'Ensure git is available on PATH.',
        'Keep workspace roots initialized as git repositories when worktree lifecycle is needed.',
        'Create worktrees only from valid git roots.',
      ],
      evidence: [
        SOURCE_FILES.workspaceManager,
        SOURCE_FILES.workspaceManagerRoute,
        SOURCE_FILES.workspaceUtils,
        SOURCE_FILES.worktreeLifecycle,
        SOURCE_FILES.worktreeRoute,
      ],
    }
  }
}

export async function createPaacWorktree(input: CreatePaacWorktreeInput): Promise<PaacWorktreeLifecycleResult> {
  const project = await requireProject(input.projectId)
  const workspace = await getProjectWorkspace(project.id)
  if (!workspace) {
    throw new PaacWorktreeLifecycleError(`Workspace not found for project: ${input.projectId}`, 'PAAC_WORKTREE_NOT_FOUND', 404)
  }
  const repoRoot = getEffectiveCwd(workspace)
  ensureGitRepo(repoRoot)

  const branchName = normalizeBranchName(input.branchName)
  const worktreePath = resolveWorktreePath(input.worktreePath, input.projectId, branchName)
  ensureUnderAgentHubDataDir(worktreePath)
  mkdirSync(path.dirname(worktreePath), { recursive: true })

  const startPoint = normalizeOptionalString(input.startPoint) ?? 'HEAD'
  const existingPaths = new Set(
    parseWorktreeList(runGit(repoRoot, ['worktree', 'list', '--porcelain'])).map((item) => path.resolve(item.path)),
  )
  if (existingPaths.has(path.resolve(worktreePath))) {
    throw new PaacWorktreeLifecycleError(`Worktree path already exists: ${worktreePath}`, 'PAAC_WORKTREE_CONFLICT', 409)
  }

  const branchExists = branchExistsInRepo(repoRoot, branchName)
  const args = branchExists
    ? ['worktree', 'add', worktreePath, branchName]
    : ['worktree', 'add', '-b', branchName, worktreePath, startPoint]
  runGit(repoRoot, args)

  const summary = await getPaacWorktreeLifecycleSummary(input.projectId)
  const createdWorktree = summary.worktrees.find((item) => path.resolve(item.path) === path.resolve(worktreePath)) ?? null
  return { summary, createdWorktree }
}

export async function removePaacWorktree(input: RemovePaacWorktreeInput): Promise<PaacWorktreeLifecycleResult> {
  const project = await requireProject(input.projectId)
  const workspace = await getProjectWorkspace(project.id)
  if (!workspace) {
    throw new PaacWorktreeLifecycleError(`Workspace not found for project: ${input.projectId}`, 'PAAC_WORKTREE_NOT_FOUND', 404)
  }
  const repoRoot = getEffectiveCwd(workspace)
  ensureGitRepo(repoRoot)

  const worktreePath = path.resolve(input.worktreePath)
  const registeredPaths = new Set(
    parseWorktreeList(runGit(repoRoot, ['worktree', 'list', '--porcelain'])).map((item) => path.resolve(item.path)),
  )
  if (!registeredPaths.has(worktreePath)) {
    throw new PaacWorktreeLifecycleError(`Worktree not found: ${worktreePath}`, 'PAAC_WORKTREE_NOT_FOUND', 404)
  }

  runGit(repoRoot, input.force ? ['worktree', 'remove', '--force', worktreePath] : ['worktree', 'remove', worktreePath])
  runGit(repoRoot, ['worktree', 'prune'])

  const summary = await getPaacWorktreeLifecycleSummary(input.projectId)
  return { summary, removedWorktree: worktreePath }
}

async function requireProject(projectId: string) {
  const project = await getProject(projectId)
  if (!project) {
    throw new PaacWorktreeLifecycleError(`Project not found: ${projectId}`, 'PAAC_WORKTREE_NOT_FOUND', 404)
  }
  return project
}

async function getProjectWorkspace(projectId: string) {
  const project = await getProject(projectId)
  if (!project) return null
  if (!project.workspaceId) return null
  return (
    (await db.query.workspaces.findFirst({
      where: eq(schema.workspaces.id, project.workspaceId),
    })) ?? null
  )
}

function runGit(cwd: string, args: string[]): string {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).trim()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new PaacWorktreeLifecycleError(`Git command failed: git ${args.join(' ')} (${message})`, 'PAAC_WORKTREE_GIT_ERROR', 500)
  }
}

function ensureGitRepo(cwd: string): void {
  try {
    runGit(cwd, ['rev-parse', '--is-inside-work-tree'])
  } catch {
    throw new PaacWorktreeLifecycleError(`Not a git repository: ${cwd}`, 'PAAC_WORKTREE_NOT_GIT_REPO', 400)
  }
}

function branchExistsInRepo(cwd: string, branchName: string): boolean {
  try {
    runGit(cwd, ['show-ref', '--verify', '--quiet', `refs/heads/${branchName}`])
    return true
  } catch {
    return false
  }
}

function resolveWorktreePath(worktreePath: string | undefined, projectId: string, branchName: string): string {
  if (worktreePath && worktreePath.trim()) {
    return path.resolve(worktreePath.trim())
  }
  const dataRoot = process.env.AGENTHUB_DATA_DIR ?? path.join(process.cwd(), '.agenthub-data')
  const safeBranch = branchName.replace(/[^0-9A-Za-z._-]+/g, '-')
  return path.join(dataRoot, 'worktrees', projectId, safeBranch)
}

function ensureUnderAgentHubDataDir(worktreePath: string): void {
  const dataRoot = path.resolve(process.env.AGENTHUB_DATA_DIR ?? path.join(process.cwd(), '.agenthub-data'))
  const worktreesRoot = path.join(dataRoot, 'worktrees')
  if (!isPathWithin(path.resolve(worktreePath), worktreesRoot)) {
    throw new PaacWorktreeLifecycleError(
      `Worktree path must stay under ${worktreesRoot}: ${worktreePath}`,
      'PAAC_WORKTREE_INVALID_INPUT',
      400,
    )
  }
}

function normalizeBranchName(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new PaacWorktreeLifecycleError('branchName is required', 'PAAC_WORKTREE_INVALID_INPUT', 400)
  }
  if (trimmed.includes('..') || trimmed.startsWith('-')) {
    throw new PaacWorktreeLifecycleError(`Invalid branch name: ${trimmed}`, 'PAAC_WORKTREE_INVALID_INPUT', 400)
  }
  return trimmed
}

function normalizeOptionalString(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function parseWorktreeList(raw: string): PaacWorktreeInfo[] {
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const worktrees: PaacWorktreeInfo[] = []
  let current: Partial<PaacWorktreeInfo> | null = null
  for (const line of lines) {
    if (line.startsWith('worktree ')) {
      if (current) {
        worktrees.push(finalizeWorktree(current))
      }
      current = { path: line.slice('worktree '.length).trim() }
      continue
    }
    if (!current) continue
    if (line.startsWith('HEAD ')) {
      current.head = line.slice('HEAD '.length).trim()
    } else if (line.startsWith('branch ')) {
      const ref = line.slice('branch '.length).trim()
      if (ref === 'detached') {
        current.detached = true
        current.branch = null
      } else {
        current.branch = ref.replace(/^refs\/heads\//, '')
      }
    } else if (line === 'detached') {
      current.detached = true
    } else if (line === 'locked') {
      current.locked = true
    } else if (line === 'prunable') {
      current.prunable = true
    }
  }
  if (current) worktrees.push(finalizeWorktree(current))
  return worktrees
}

function finalizeWorktree(input: Partial<PaacWorktreeInfo>): PaacWorktreeInfo {
  return {
    path: input.path ? path.resolve(input.path) : '',
    branch: input.branch ?? null,
    head: input.head ?? null,
    detached: input.detached ?? false,
    locked: input.locked ?? false,
    prunable: input.prunable ?? false,
  }
}

function safeTrim(value: string): string {
  return value.trim()
}
