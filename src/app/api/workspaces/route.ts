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
    const status =
      err instanceof WorkspaceManagerServiceError && err.code === 'WORKSPACE_ALREADY_EXISTS' ? 409 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
