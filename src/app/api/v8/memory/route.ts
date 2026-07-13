import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createMemory, buildMemorySnapshot } from '@/server/v8/memory'
import { listProjectWorkspaceItems } from '@/server/project-workspace'

const CreateMemoryBody = z.object({
  organizationId: z.string().min(1),
  memoryType: z.enum(['project-decision', 'execution-experience', 'fact', 'lesson']),
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(5000),
  sourceType: z.enum(['project-observation', 'task-result', 'support-bundle', 'retro']),
  sourceId: z.string().min(1),
  sourceEvidenceRefs: z.array(z.string().min(1)).default([]),
  createdBy: z.string().min(1).default('local-user'),
  sensitivity: z.enum(['public', 'org', 'restricted']).optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const query = url.searchParams.get('q') ?? ''
  const projects = await listProjectWorkspaceItems()
  const snapshot = buildMemorySnapshot(
    organizationId,
    role,
    query,
    projects.filter((project) => project.project.ownerId === organizationId),
  )
  return NextResponse.json({ snapshot })
}

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateMemoryBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const memory = createMemory(parsed.data)
  return NextResponse.json({ memory }, { status: 201 })
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
