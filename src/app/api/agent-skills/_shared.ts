import { NextResponse } from 'next/server'
import { z } from 'zod'

export const AgentSkillRole = z.enum(['viewer', 'member', 'admin', 'owner'])

export const AgentSkillImportSourceType = z.enum(['registry', 'external'])

export function parseAgentSkillContext(request: Request): { organizationId: string; role: z.infer<typeof AgentSkillRole> } {
  const url = new URL(request.url)
  return {
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: normalizeRole(request.headers.get('x-org-role') ?? url.searchParams.get('role')),
  }
}

export function requireAgentSkillMutable(role: z.infer<typeof AgentSkillRole>) {
  if (role === 'viewer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}

function normalizeRole(value: string | null): z.infer<typeof AgentSkillRole> {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
