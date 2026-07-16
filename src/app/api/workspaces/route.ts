import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { createWorkspace, listWorkspaces, WorkspaceManagerServiceError } from '@/server/workspace-manager-service'

export async function GET() {
  try {
    const workspaces = await listWorkspaces()
    return NextResponse.json({ workspaces })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateBody = z.object({
  projectId: z.string().min(1),
  boundPath: z.string().optional(),
  mode: z.enum(['sandbox', 'local']).optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const workspace = await createWorkspace(parsed.data.projectId, {
      boundPath: parsed.data.boundPath,
      mode: parsed.data.mode,
    })
    return NextResponse.json({ workspace }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = err instanceof WorkspaceManagerServiceError ? getWorkspaceStatus(err.code) : 500
    return NextResponse.json({ error: message }, { status })
  }
}

function getWorkspaceStatus(
  code: WorkspaceManagerServiceError['code'],
): 400 | 403 | 404 | 409 | 500 {
  switch (code) {
    case 'WORKSPACE_ALREADY_EXISTS':
      return 409
    case 'BOUND_PATH_NOT_FOUND':
      return 404
    case 'BOUND_PATH_WINDOWS_ABSOLUTE_REQUIRED':
    case 'BOUND_PATH_NOT_ABSOLUTE':
    case 'BOUND_PATH_NOT_DIRECTORY':
      return 400
    case 'BOUND_PATH_NOT_READABLE_WRITABLE':
    case 'BOUND_PATH_NOT_ALLOWED':
      return 403
    case 'WORKSPACE_NOT_FOUND':
      return 404
    case 'WORKSPACE_CREATE_FAILED':
    default:
      return 500
  }
}
