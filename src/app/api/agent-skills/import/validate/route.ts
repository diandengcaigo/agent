import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

import { buildSkillBundleGovernance } from '@/server/capability-import-governance'

const SkillImport = z.object({
  name: z.string().min(1).max(128),
  content: z.string().min(1),
  description: z.string().max(500).default(''),
  triggerKeywords: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  agentId: z.string().min(1).nullable().optional(),
})

const ValidateBody = z.object({
  skills: z.array(SkillImport).min(1).max(50),
  sourceType: z.enum(['registry', 'external']).default('registry'),
  sourceRef: z.string().min(1).max(256).optional(),
  sourceVersion: z.string().min(1).max(128).optional(),
})

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = ValidateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  const url = new URL(req.url)
  const organizationId = req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user'
  const role = normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role'))
  const governance = buildSkillBundleGovernance({
    targetOrganizationId: organizationId,
    targetRole: role,
    skills: parsed.data.skills,
    sourceType: parsed.data.sourceType,
    sourceRef: parsed.data.sourceRef,
    sourceVersion: parsed.data.sourceVersion,
    allowExternalSources: false,
  })

  return NextResponse.json({ governance })
}

function normalizeRole(value: string | null): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
