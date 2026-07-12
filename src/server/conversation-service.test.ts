import { afterEach, describe, expect, it, vi } from 'vitest'
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { AgentRunner } from './agent-runner'
import { createConversation, ensureAtMostOneOrchestrator, sendMessage } from './conversation-service'

vi.mock('./agent-runner', () => ({
  AgentRunner: {
    run: vi.fn(),
  },
}))

let createdConversationId: string | null = null

afterEach(async () => {
  if (createdConversationId) {
    await db.delete(schema.messages).where(eq(schema.messages.conversationId, createdConversationId))
    await db.delete(schema.workspaces).where(eq(schema.workspaces.conversationId, createdConversationId))
    await db.delete(schema.conversations).where(eq(schema.conversations.id, createdConversationId))
    createdConversationId = null
  }
  vi.resetAllMocks()
})

describe('ensureAtMostOneOrchestrator', () => {
  it('allows zero or one orchestrator', () => {
    expect(() =>
      ensureAtMostOneOrchestrator([
        { id: 'a', isOrchestrator: false },
        { id: 'b', isOrchestrator: true },
      ]),
    ).not.toThrow()
  })

  it('rejects multiple orchestrators in the same conversation', () => {
    expect(() =>
      ensureAtMostOneOrchestrator([
        { id: 'a', isOrchestrator: true },
        { id: 'b', isOrchestrator: true },
      ]),
    ).toThrow('at most one Orchestrator')
  })
})

describe('sendMessage deploy interception', () => {
  it('routes a simple deploy command through deploy handling without starting AgentRunner', async () => {
    const conversation = await createConversation({
      mode: 'single',
      agentIds: ['ag_frontend'],
      title: 'Deploy Intercept',
    })
    createdConversationId = conversation.id

    const result = await sendMessage({ conversationId: conversation.id, content: '/deploy' })

    expect(result.runIds).toEqual([])
    expect(result.deploy).toBeDefined()
    expect(AgentRunner.run).not.toHaveBeenCalled()
  })
})
