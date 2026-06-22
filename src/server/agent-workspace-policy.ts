import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'

export async function getAgentWorkspacePathAllowlist(agentId: string): Promise<string[]> {
  const agent = await db.query.agents.findFirst({
    where: eq(schema.agents.id, agentId),
  })
  return agent?.workspacePathAllowlist ?? []
}

