import { NextResponse } from 'next/server'
import { z } from 'zod'

import { connectRepo, getConnectionStatus, GitHubPrServiceError } from '@/server/github-pr-service'

const ConnectBody = z.object({
  owner: z.string().min(1),
  repo: z.string().min(1),
  token: z.string().min(1),
  defaultBranch: z.string().min(1).optional(),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

/**
 * POST /api/projects/[id]/github/connect
 *
 * Connects a GitHub repository to the project.
 * Encrypts the token via SecretStore and stores the connection.
 */
export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = ConnectBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body — owner, repo, and token are required', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const connection = await connectRepo({
      projectId: id,
      ...parsed.data,
    })

    return NextResponse.json(
      {
        connection: {
          id: connection.id,
          project_id: connection.project_id,
          owner: connection.owner,
          repo: connection.repo,
          default_branch: connection.default_branch,
          status: connection.status,
          created_at: connection.created_at,
        },
      },
      { status: 201 },
    )
  } catch (err) {
    if (err instanceof GitHubPrServiceError) {
      const status =
        err.code === 'PROJECT_NOT_FOUND'
          ? 404
          : err.code === 'CONNECTION_ALREADY_EXISTS'
            ? 409
            : 400
      return NextResponse.json({ error: err.message, code: err.code }, { status })
    }
    console.error('[github/connect] POST failed', err)
    return NextResponse.json({ error: 'Failed to connect repository' }, { status: 500 })
  }
}

/**
 * GET /api/projects/[id]/github/connect
 *
 * Returns the GitHub connection status for the project.
 */
export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params

  try {
    const connection = await getConnectionStatus(id)

    if (!connection) {
      return NextResponse.json(
        { connected: false, connection: null },
        { status: 200 },
      )
    }

    return NextResponse.json(
      {
        connected: true,
        connection: {
          id: connection.id,
          project_id: connection.project_id,
          owner: connection.owner,
          repo: connection.repo,
          default_branch: connection.default_branch,
          status: connection.status,
          created_at: connection.created_at,
        },
      },
      { status: 200 },
    )
  } catch (err) {
    console.error('[github/connect] GET failed', err)
    return NextResponse.json({ error: 'Failed to get connection status' }, { status: 500 })
  }
}
