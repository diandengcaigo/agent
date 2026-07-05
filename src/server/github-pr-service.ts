import { existsSync } from 'node:fs'
import path from 'node:path'

import { eq } from 'drizzle-orm'
import { simpleGit } from 'simple-git'

import { db, schema } from '@/db/client'
import { getProject } from '@/server/project-service'
import { getReview } from '@/server/review-result-service'

// ─── Types ──────────────────────────────────────────────────

export interface CreatePrInput {
  reviewId: string
  projectId: string
  taskId: string
  branchName: string
  baseBranch?: string // default: 'main'
  commitMessage?: string
}

export interface PrResult {
  reviewId: string
  branchName: string
  commitSha: string
  prUrl?: string // local git, no remote PR URL
  status: 'created' | 'failed'
  error?: string
}

// ─── Error ──────────────────────────────────────────────────

export class GitReviewServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'GIT_BRANCH_EXISTS'
      | 'GIT_COMMIT_FAILED'
      | 'REVIEW_NOT_FOUND'
      | 'WORKSPACE_NOT_FOUND',
  ) {
    super(message)
    this.name = 'GitReviewServiceError'
  }
}

// ─── Helpers ───────────────────────────────────────────────

/**
 * Resolve the local workspace path for a given project.
 * Checks workspace.boundPath (local mode) or workspace.rootPath.
 */
async function resolveWorkspacePath(projectId: string): Promise<string> {
  const project = await getProject(projectId)
  if (!project) {
    throw new GitReviewServiceError(
      `Project not found: ${projectId}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  if (!project.workspaceId) {
    throw new GitReviewServiceError(
      `Project ${projectId} has no workspace assigned`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.id, project.workspaceId),
  })

  if (!workspace) {
    throw new GitReviewServiceError(
      `Workspace not found: ${project.workspaceId}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  // Prefer boundPath (local mode), fall back to rootPath
  const wsPath = workspace.boundPath || workspace.rootPath
  if (!wsPath) {
    throw new GitReviewServiceError(
      `Workspace ${workspace.id} has no boundPath or rootPath`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  return wsPath
}

// ─── Main ──────────────────────────────────────────────────

/**
 * createReviewBranch
 * 1. Loads the review record (for changedFilesJson).
 * 2. Resolves the local workspace path from the project.
 * 3. Creates a new git branch from baseBranch.
 * 4. Commits the changed files with the provided message.
 * Returns branch name and commit SHA.
 */
export async function createReviewBranch(input: CreatePrInput): Promise<PrResult> {
  // ── 1. Load review ──
  let review
  try {
    review = await getReview(input.reviewId)
  } catch {
    throw new GitReviewServiceError(
      `Review not found: ${input.reviewId}`,
      'REVIEW_NOT_FOUND',
    )
  }

  // ── 2. Resolve workspace path ──
  const workspacePath = await resolveWorkspacePath(input.projectId)

  // ── 3. Parse changed files ──
  let changedFiles: string[] = []
  try {
    changedFiles = JSON.parse(review.changedFilesJson)
  } catch {
    changedFiles = []
  }

  if (changedFiles.length === 0) {
    return {
      reviewId: input.reviewId,
      branchName: input.branchName,
      commitSha: '',
      status: 'failed',
      error: 'No changed files to commit',
    }
  }

  // ── 4. Git operations ──
  const baseBranch = input.baseBranch ?? 'main'
  const commitMessage = input.commitMessage ?? `feat: review ${input.reviewId} changes`

  const git = simpleGit(workspacePath)

  try {
    // 4a. Check if workspace path exists
    if (!existsSync(workspacePath)) {
      throw new GitReviewServiceError(
        `Workspace path does not exist: ${workspacePath}`,
        'WORKSPACE_NOT_FOUND',
      )
    }

    // 4b. Check branch doesn't already exist
    const branchList = await git.branchLocal()
    if (branchList.all.includes(input.branchName)) {
      throw new GitReviewServiceError(
        `Branch "${input.branchName}" already exists`,
        'GIT_BRANCH_EXISTS',
      )
    }

    // 4c. Create branch from baseBranch
    await git.checkoutBranch(input.branchName, baseBranch)

    // 4d. Stage and commit changed files
    for (const file of changedFiles) {
      const absPath = path.resolve(workspacePath, file)
      if (existsSync(absPath)) {
        await git.add(file)
      }
    }

    const commitResult = await git.commit(commitMessage)
    const commitSha = commitResult.commit ?? ''

    if (!commitSha) {
      throw new GitReviewServiceError(
        'Commit produced no SHA — no changes to commit',
        'GIT_COMMIT_FAILED',
      )
    }

    return {
      reviewId: input.reviewId,
      branchName: input.branchName,
      commitSha,
      status: 'created',
    }
  } catch (err) {
    // Re-throw known errors
    if (err instanceof GitReviewServiceError) throw err

    const message = err instanceof Error ? err.message : String(err)
    throw new GitReviewServiceError(
      `Git commit failed: ${message}`,
      'GIT_COMMIT_FAILED',
    )
  }
}
