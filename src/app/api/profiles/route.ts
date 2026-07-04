/**
 * GET /api/profiles — list all profiles
 * POST /api/profiles — create profile
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { statusForErrorMessage } from '@/server/api-error'
import { listProfiles, createProfile } from '@/server/profile-service'

export async function GET() {
  try {
    const profiles = await listProfiles()
    return NextResponse.json(profiles.map(p => ({ id: p.id, name: p.name, isActive: p.isActive })))
  } catch (err) {
    console.warn('[api/profiles] list failed', err)
    return NextResponse.json({ error: 'Failed to list profiles' }, { status: 500 })
  }
}

const CreateProfileBody = z.object({
  name: z.string().min(1).max(128),
  description: z.string().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  isActive: z.boolean().optional(),
})

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateProfileBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid body', issues: parsed.error.issues },
      { status: 400 },
    )
  }

  try {
    const profile = await createProfile({
      name: parsed.data.name,
      description: parsed.data.description,
      config: parsed.data.config,
      isActive: parsed.data.isActive,
    })
    return NextResponse.json(profile, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create profile'
    console.warn('[api/profiles] create failed', err)
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
