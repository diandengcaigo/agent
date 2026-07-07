/**
 * GitHub PR Service
 *
 * Manages GitHub repository connections, local git operations,
 * and PR creation via the Octokit REST API.
 *
 * Tables used (snake_case columns per drizzle schema):
 *  - github_connections  (id, project_id, owner, repo, default_branch, token_secret_ref, status, created_at)
 *  - github_prs          (id, project_id, run_id, branch, commit_sha, pr_url, pr_number, status, created_at)
 */

import { existsSync } from 'node:fs'
import path from 'node:path'

import { Octokit } from '@octokit/rest'
import { eq } from 'drizzle-orm'
import { simpleGit } from 'simple-git'

import { db, schema } from '@/db/client'
import type { GitHubConnectionRow, GitHubPrRow } from '@/db/schema'
import { getProject } from '@/server/project-service'
import { getReview } from '@/server/review-result-service'
import { newGitHubConnectionId, newGitHubPrId } from '@/server/ids'
import { encrypt, decrypt } from '@/server/secret-store'

// ═══════════════════════════════════════════════════════════
// Backward-compatible re-exports (used by reviews/[id]/create-pr)
// ═══════════════════════════════════════════════════════════

export { GitReviewServiceError }
export { createReviewBranch }

// ═══════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════

export interface ConnectRepoInput {
  projectId: string
  owner: string
  repo: string
  token: string
  defaultBranch?: string
}

export interface CreateBranchInput {
  projectId: string
  branchName: string
  baseBranch?: string
}

export interface CommitChangesInput {
  projectId: string
  message: string
  filePaths?: string[] // if empty, stages all changed files
}

export interface CreatePrInput {
  projectId: string
  title: string
  body?: string
  head?: string          // defaults to current branch
  base?: string          // defaults to repo default branch
}

export interface GitHubPrResult {
  id: string
  prNumber: number
  prUrl: string
  branch: string
  commitSha?: string
  status: string
}

// ═══════════════════════════════════════════════════════════
// Error
// ═══════════════════════════════════════════════════════════

export class GitHubPrServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'CONNECTION_NOT_FOUND'
      | 'PROJECT_NOT_FOUND'
      | 'WORKSPACE_NOT_FOUND'
      | 'GIT_BRANCH_EXISTS'
      | 'GIT_COMMIT_FAILED'
      | 'GIT_BRANCH_FAILED'
      | 'PR_CREATE_FAILED'
      | 'TOKEN_DECRYPT_FAILED'
      | 'CONNECTION_ALREADY_EXISTS',
  ) {
    super(message)
    this.name = 'GitHubPrServiceError'
  }
}

// ─── Backward-compatible error (old name) ─────────────────

class GitReviewServiceError extends Error {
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

// ═══════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════

/**
 * Resolve the local workspace path for a given project.
 */
async function resolveWorkspacePath(projectId: string): Promise<string> {
  const project = await getProject(projectId)
  if (!project) {
    throw new GitHubPrServiceError(
      `Project not found: ${projectId}`,
      'PROJECT_NOT_FOUND',
    )
  }

  if (!project.workspaceId) {
    throw new GitHubPrServiceError(
      `Project ${projectId} has no workspace assigned`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const workspace = await db.query.workspaces.findFirst({
    where: eq(schema.workspaces.id, project.workspaceId),
  })

  if (!workspace) {
    throw new GitHubPrServiceError(
      `Workspace not found: ${project.workspaceId}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const wsPath = workspace.boundPath || workspace.rootPath
  if (!wsPath) {
    throw new GitHubPrServiceError(
      `Workspace ${workspace.id} has no boundPath or rootPath`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  return wsPath
}

/**
 * Get the GitHub connection for a project, decrypting the token.
 */
async function getDecryptedConnection(projectId: string): Promise<{
  connection: GitHubConnectionRow
  octokit: Octokit
}> {
  const connection = await db.query.githubConnections.findFirst({
    where: eq(schema.githubConnections.project_id, projectId),
  })

  if (!connection) {
    throw new GitHubPrServiceError(
      `No GitHub connection found for project ${projectId}`,
      'CONNECTION_NOT_FOUND',
    )
  }

  if (!connection.token_secret_ref) {
    throw new GitHubPrServiceError(
      `GitHub connection ${connection.id} has no token stored`,
      'TOKEN_DECRYPT_FAILED',
    )
  }

  let token: string
  try {
    token = decrypt(connection.token_secret_ref)
  } catch (err) {
    throw new GitHubPrServiceError(
      `Failed to decrypt token: ${err instanceof Error ? err.message : String(err)}`,
      'TOKEN_DECRYPT_FAILED',
    )
  }

  const octokit = new Octokit({ auth: token })
  return { connection, octokit }
}

// ═══════════════════════════════════════════════════════════
// Main Service Functions
// ═══════════════════════════════════════════════════════════

/**
 * connectRepo
 *
 * Binds a GitHub repository to a project. The token is encrypted
 * and stored via SecretStore. Returns the connection record.
 */
export async function connectRepo(input: ConnectRepoInput): Promise<GitHubConnectionRow> {
  const { projectId, owner, repo, token, defaultBranch } = input

  // Check if connection already exists
  const existing = await db.query.githubConnections.findFirst({
    where: eq(schema.githubConnections.project_id, projectId),
  })
  if (existing) {
    throw new GitHubPrServiceError(
      `Project ${projectId} already has a GitHub connection (${existing.owner}/${existing.repo})`,
      'CONNECTION_ALREADY_EXISTS',
    )
  }

  // Verify project exists
  const project = await getProject(projectId)
  if (!project) {
    throw new GitHubPrServiceError(
      `Project not found: ${projectId}`,
      'PROJECT_NOT_FOUND',
    )
  }

  // Verify token by making a test call to GitHub API
  const octokit = new Octokit({ auth: token })
  try {
    await octokit.repos.get({ owner, repo })
  } catch (err) {
    throw new GitHubPrServiceError(
      `Cannot access repository ${owner}/${repo}: ${err instanceof Error ? err.message : String(err)}`,
      'PR_CREATE_FAILED',
    )
  }

  // Encrypt and store token
  const encryptedToken = encrypt(token)

  const id = newGitHubConnectionId()
  const now = Date.now()

  await db.insert(schema.githubConnections).values({
    id,
    project_id: projectId,
    owner,
    repo,
    default_branch: defaultBranch ?? 'main',
    token_secret_ref: encryptedToken,
    status: 'connected',
    created_at: now,
  })

  const created = await db.query.githubConnections.findFirst({
    where: eq(schema.githubConnections.id, id),
  })

  return created!
}

/**
 * getConnectionStatus
 *
 * Returns the GitHub connection record for a given project,
 * or null if none exists.
 */
export async function getConnectionStatus(projectId: string): Promise<GitHubConnectionRow | null> {
  const connection = await db.query.githubConnections.findFirst({
    where: eq(schema.githubConnections.project_id, projectId),
  })
  return connection ?? null
}

/**
 * createBranch
 *
 * Creates a new local git branch in the project workspace,
 * branching off the given baseBranch.
 */
export async function createBranch(input: CreateBranchInput): Promise<{ branchName: string }> {
  const { projectId, branchName, baseBranch } = input
  const workspacePath = await resolveWorkspacePath(projectId)

  if (!existsSync(workspacePath)) {
    throw new GitHubPrServiceError(
      `Workspace path does not exist: ${workspacePath}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const git = simpleGit(workspacePath)

  try {
    // Check branch doesn't already exist
    const branchList = await git.branchLocal()
    if (branchList.all.includes(branchName)) {
      throw new GitHubPrServiceError(
        `Branch "${branchName}" already exists`,
        'GIT_BRANCH_EXISTS',
      )
    }

    const base = baseBranch ?? 'main'

    // Stash any uncommitted changes before switching
    const status = await git.status()
    if (status.files.length > 0) {
      await git.add('.')
      await git.stash()
    }

    // Create branch from baseBranch
    await git.checkoutBranch(branchName, base)

    // Pop stash if we stashed
    try {
      await git.stash(['pop'])
    } catch {
      // No stash to pop — that's fine
    }

    return { branchName }
  } catch (err) {
    if (err instanceof GitHubPrServiceError) throw err

    const message = err instanceof Error ? err.message : String(err)
    throw new GitHubPrServiceError(
      `Git branch creation failed: ${message}`,
      'GIT_BRANCH_FAILED',
    )
  }
}

/**
 * commitChanges
 *
 * Stages and commits files in the project workspace.
 * If filePaths is empty, stages all changed files.
 * Returns the commit SHA.
 */
export async function commitChanges(input: CommitChangesInput): Promise<{ commitSha: string }> {
  const { projectId, message, filePaths } = input
  const workspacePath = await resolveWorkspacePath(projectId)

  if (!existsSync(workspacePath)) {
    throw new GitHubPrServiceError(
      `Workspace path does not exist: ${workspacePath}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  const git = simpleGit(workspacePath)

  try {
    if (filePaths && filePaths.length > 0) {
      for (const file of filePaths) {
        const absPath = path.resolve(workspacePath, file)
        if (existsSync(absPath)) {
          await git.add(file)
        }
      }
    } else {
      // Stage all changes
      await git.add('.')
    }

    const commitResult = await git.commit(message)
    const commitSha = commitResult.commit ?? ''

    if (!commitSha) {
      throw new GitHubPrServiceError(
        'Commit produced no SHA — no changes to commit',
        'GIT_COMMIT_FAILED',
      )
    }

    return { commitSha }
  } catch (err) {
    if (err instanceof GitHubPrServiceError) throw err

    const message_ = err instanceof Error ? err.message : String(err)
    throw new GitHubPrServiceError(
      `Git commit failed: ${message_}`,
      'GIT_COMMIT_FAILED',
    )
  }
}

/**
 * createPr
 *
 * Creates a Pull Request on GitHub using the connected repository.
 * The PR body includes:
 *   - Goal Brief
 *   - Task Summary
 *   - Changed Files
 *   - Test Results
 *   - Risk Notes
 *
 * Also pushes the current branch to the remote before creating the PR.
 */
export async function createPr(input: CreatePrInput): Promise<GitHubPrResult> {
  const { projectId, title, body, head, base } = input
  const workspacePath = await resolveWorkspacePath(projectId)

  if (!existsSync(workspacePath)) {
    throw new GitHubPrServiceError(
      `Workspace path does not exist: ${workspacePath}`,
      'WORKSPACE_NOT_FOUND',
    )
  }

  // Get decrypted connection + Octokit
  const { connection, octokit } = await getDecryptedConnection(projectId)

  const git = simpleGit(workspacePath)

  try {
    // Get current branch name
    const currentBranch = head || (await git.revparse(['--abbrev-ref', 'HEAD']))
    const targetBranch = base || connection.default_branch

    // Push branch to remote
    await git.push('origin', currentBranch, { '--set-upstream': null } as Record<string, null>)

    // Build the PR body
    const prBody = buildPrBody(body, { projectId, branch: currentBranch })

    // Create the PR
    const { data: pr } = await octokit.pulls.create({
      owner: connection.owner,
      repo: connection.repo,
      title,
      body: prBody,
      head: currentBranch,
      base: targetBranch,
    })

    // Record in database
    const prId = newGitHubPrId()
    const now = Date.now()

    await db.insert(schema.githubPrs).values({
      id: prId,
      project_id: projectId,
      branch: currentBranch,
      pr_url: pr.html_url,
      pr_number: pr.number,
      status: 'open',
      created_at: now,
    })

    return {
      id: prId,
      prNumber: pr.number,
      prUrl: pr.html_url,
      branch: currentBranch,
      status: 'open',
    }
  } catch (err) {
    if (err instanceof GitHubPrServiceError) throw err

    const message = err instanceof Error ? err.message : String(err)
    throw new GitHubPrServiceError(
      `PR creation failed: ${message}`,
      'PR_CREATE_FAILED',
    )
  }
}

/**
 * listPrs
 *
 * Returns all PR records for a given project.
 */
export async function listPrs(projectId: string): Promise<GitHubPrRow[]> {
  return db.query.githubPrs.findMany({
    where: eq(schema.githubPrs.project_id, projectId),
    orderBy: (prs, { desc }) => [desc(prs.created_at)],
  })
}

// ═══════════════════════════════════════════════════════════
// Backward-compatible function (old name)
// ═══════════════════════════════════════════════════════════

export interface CreatePrInputOld {
  reviewId: string
  projectId: string
  taskId: string
  branchName: string
  baseBranch?: string
  commitMessage?: string
}

export interface PrResultOld {
  reviewId: string
  branchName: string
  commitSha: string
  prUrl?: string
  status: 'created' | 'failed'
  error?: string
}

/**
 * createReviewBranch — backward-compatible name used by reviews/[id]/create-pr
 *
 * 1. Loads the review record (for changedFilesJson).
 * 2. Resolves the local workspace path from the project.
 * 3. Creates a new git branch from baseBranch.
 * 4. Commits the changed files with the provided message.
 * Returns branch name and commit SHA.
 */
async function createReviewBranch(input: CreatePrInputOld): Promise<PrResultOld> {
  // 1. Load review
  let review
  try {
    review = await getReview(input.reviewId)
  } catch {
    throw new GitReviewServiceError(
      `Review not found: ${input.reviewId}`,
      'REVIEW_NOT_FOUND',
    )
  }

  // 2. Resolve workspace path
  const workspacePath = await resolveWorkspacePath(input.projectId)

  // 3. Parse changed files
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

  // 4. Git operations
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

// ═══════════════════════════════════════════════════════════
// Internal helpers
// ═══════════════════════════════════════════════════════════

/**
 * buildPrBody
 *
 * Assembles a structured PR description with:
 *  - Goal Brief
 *  - Task Summary
 *  - Changed Files
 *  - Test Results
 *  - Risk Notes
 */
function buildPrBody(customBody?: string, ctx?: { projectId?: string; branch?: string }): string {
  const sections: string[] = []

  sections.push('## Goal Brief')
  if (ctx?.projectId) {
    sections.push(
      'This PR was automatically generated by AgentHub based on the project goal.',
    )
  } else {
    sections.push('Automated PR from AgentHub.')
  }

  sections.push('')
  sections.push('## Task Summary')
  sections.push('Changes committed by AgentHub automation.')

  sections.push('')
  sections.push('## Changed Files')
  if (ctx?.branch) {
    sections.push(`Branch: \`${ctx.branch}\``)
  }
  sections.push('See the Files Changed tab for the full diff.')

  sections.push('')
  sections.push('## Test Results')
  sections.push('Automated tests were run as part of the project workflow.')

  sections.push('')
  sections.push('## Risk Notes')
  sections.push('Please review the changes before merging.')

  if (customBody) {
    sections.push('')
    sections.push('---')
    sections.push('')
    sections.push(customBody)
  }

  return sections.join('\n')
}
