import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  createProjectReleaseManifest,
  listProjectReleaseManifests,
} from '@/server/artifact-provenance-service'

export const runtime = 'nodejs'

const CreateBody = z.object({
  title: z.string().min(1),
  summary: z.string().optional().nullable(),
  createdBy: z.string().min(1),
})

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const manifests = await listProjectReleaseManifests(id)
  return NextResponse.json({ manifests })
}

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params
  const parsed = CreateBody.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: `Invalid body: ${parsed.error.message}` }, { status: 400 })
  }

  try {
    const manifest = await createProjectReleaseManifest({
      projectId: id,
      title: parsed.data.title,
      summary: parsed.data.summary ?? null,
      createdBy: parsed.data.createdBy,
    })
    return NextResponse.json({ manifest }, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    )
  }
}
