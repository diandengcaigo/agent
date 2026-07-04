import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { FsServiceError, getWorkspaceForConversation, writeFileInWorkspace } from '@/server/fs-service'
import { WorkspacePathError } from '@/server/workspace-utils'

interface RouteContext {
  params: Promise<{ id: string }>
}

const Body = z.object({
  path: z.string().min(1),
  content: z.string(),
})

export async function POST(req: NextRequest, ctx: RouteContext) {
  const { id } = await ctx.params
  const raw = await req.json().catch(() => null)
  const parsed = Body.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const workspace = await getWorkspaceForConversation(id)
  if (!workspace) {
    return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
  }

  try {
    const result = writeFileInWorkspace(workspace, parsed.data.path, parsed.data.content)
    return NextResponse.json(result)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof WorkspacePathError
        ? 403
        : err instanceof FsServiceError &&
            (err.code === 'CONTENT_TOO_LARGE' ||
              err.code === 'WORKSPACE_QUOTA_EXCEEDED' ||
              err.code === 'WORKSPACE_FILE_COUNT_EXCEEDED')
          ? 413
          : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
