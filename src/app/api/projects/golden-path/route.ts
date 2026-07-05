import { NextResponse } from 'next/server'
import { z } from 'zod'

import { createGoldenPathProject } from '@/server/golden-path-service'

export const runtime = 'nodejs'

const BodySchema = z.object({
  name: z.string().optional(),
  goal: z.string().optional(),
  primaryConversationId: z.string().nullable().optional(),
  createdBy: z.string().optional(),
})

export async function POST(req: Request) {
  const parsed = BodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: `Invalid body: ${parsed.error.message}` }, { status: 400 })
  }

  try {
    const result = await createGoldenPathProject(parsed.data)
    return NextResponse.json(result, { status: 201 })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    )
  }
}
