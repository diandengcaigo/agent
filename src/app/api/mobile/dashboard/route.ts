import { desc, eq, inArray } from 'drizzle-orm'
import type { NextRequest } from 'next/server'

import { db, schema } from '@/db/client'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'
import { getMobileSnapshot } from '@/server/mobile-service'

export const OPTIONS = mobileOptions

export async function GET(req: NextRequest) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const snapshot = await getMobileSnapshot()
  const conversationIds = snapshot.conversations.map((conversation) => conversation.id)
  const allRuns = conversationIds.length
    ? await db.query.agentRuns.findMany({
        where: inArray(schema.agentRuns.conversationId, conversationIds),
        orderBy: [desc(schema.agentRuns.startedAt)],
      })
    : []
  const failedRows = await db.query.agentRuns.findMany({
    where: eq(schema.agentRuns.status, 'failed'),
  })

  const runByConversation = new Map<string, typeof allRuns[number][]>()
  for (const run of allRuns) {
    const list = runByConversation.get(run.conversationId) ?? []
    list.push(run)
    runByConversation.set(run.conversationId, list)
  }

  return mobileJson(req, {
    dashboard: {
      projects: snapshot.conversations.map((conversation) => ({
        id: conversation.id,
        name: conversation.title,
        status: conversation.runningRunCount > 0 ? 'active' : 'idle',
        runCount: runByConversation.get(conversation.id)?.length ?? 0,
        pendingApprovals: conversation.pendingQuestionCount + conversation.pendingWriteCount,
        lastRun: runByConversation.get(conversation.id)?.[0]
          ? {
              id: runByConversation.get(conversation.id)![0]!.id,
              status: runByConversation.get(conversation.id)![0]!.status,
              startedAt: runByConversation.get(conversation.id)![0]!.startedAt,
            }
          : undefined,
      })),
      runningRuns: snapshot.runningRuns.length,
      pendingApprovals: snapshot.pendingQuestions.length + snapshot.pendingWrites.length,
      recentFailures: failedRows.length,
    },
  })
}
