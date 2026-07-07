import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createBranch,
  commitChanges,
  createPr,
  listPrs,
  GitHubPrServiceError,
} from '@/server/github-pr-service'

const CreateBranchBody = z.object({
  branchName: z.string().min(1),
  baseBranch: z.string().optional(),
})

const CommitChangesBody = z.object({
  message: z.string().min(1),
  filePaths: z.array(z.string()).optional(),
})

const CreatePrBody = z.object({
  title: z.string().min(1),
  body: z.string().optional(),
  head: z.string().optional(),
  base: z.string().optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

/**
 * POST /api/projects/[id]/github/pr
 *
 * Creates a Pull Request on GitHub.
 * Supported modes via JSON body fields:
 *   - title, body, head, base: creates a PR directly
 *   - branchName: if provided, creates a branch first
 *   - message + filePaths: if provided with branchName, commits changes
 */
export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)

  if (!raw || !raw.title) {
    return NextResponse.json(
      { error: 'Invalid body — title is required' },
      { status: 400 },
    )
  }

  const parsed = CreatePrBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    // If branchName is provided, create the branch first
    if (raw.branchName) {
      const branchParsed = CreateBranchBody.safeParse(raw)
      if (!branchParsed.success) {
        return NextResponse.json(
          { error: 'Invalid branchName params', issues: branchParsed.error.issues },
          { status: 400 },
        )
      }
      await createBranch({
        projectId: id,
        branchName: branchParsed.data.branchName,
        baseBranch: branchParsed.data.baseBranch,
      })
    }

    // If message is provided, commit changes first
    if (raw.message) {
      const commitParsed = CommitChangesBody.safeParse(raw)
      if (!commitParsed.success) {
        return NextResponse.json(
          { error: 'Invalid commit params', issues: commitParsed.error.issues },
          { status: 400 },
        )
      }
      await commitChanges({
        projectId: id,
        message: commitParsed.data.message,
        filePaths: commitParsed.data.filePaths,
      })
    }

    // Create the PR
    const pr = await createPr({
      projectId: id,
      title: parsed.data.title,
      body: parsed.data.body,
      head: parsed.data.head,
      base: parsed.data.base,
    })

    return NextResponse.json({ pr }, { status: 201 })
  } catch (err) {
    if (err instanceof GitHubPrServiceError) {
      const status =
        err.code === 'CONNECTION_NOT_FOUND' || err.code === 'PROJECT_NOT_FOUND'
          ? 404
          : err.code === 'GIT_BRANCH_EXISTS'
            ? 409
            : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[github/pr] POST failed', err)
    return NextResponse.json({ error: 'Failed to create PR' }, { status: 500 })
  }
}

/**
 * GET /api/projects/[id]/github/pr
 *
 * Returns all PRs for the project.
 */
export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    const prs = await listPrs(id)
    return NextResponse.json({ prs }, { status: 200 })
  } catch (err) {
    console.error('[github/pr] GET failed', err)
    return NextResponse.json({ error: 'Failed to list PRs' }, { status: 500 })
  }
}
