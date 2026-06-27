import { beforeEach, describe, expect, it, vi } from 'vitest'

import { executeImport, previewImport } from './instance-import-service'
import type { InstancePackage } from './instance-export-service'

const dbMocks = vi.hoisted(() => ({
  deleteWhere: vi.fn(),
  select: vi.fn(),
  agentsValues: vi.fn(),
  agentSkillsValues: vi.fn(),
  projectMemoriesValues: vi.fn(),
  conversationsValues: vi.fn(),
  messagesValues: vi.fn(),
  artifactsValues: vi.fn(),
  cronJobsValues: vi.fn(),
  webhookSubscriptionsValues: vi.fn(),
}))

const drizzleMocks = vi.hoisted(() => ({
  eq: vi.fn((field, value) => ({ op: 'eq', field, value })),
  inArray: vi.fn((field, values) => ({ op: 'inArray', field, values })),
}))

const idMocks = vi.hoisted(() => ({
  newId: vi.fn((prefix: string) => `${prefix}_renamed`),
}))

vi.mock('drizzle-orm', () => ({
  eq: drizzleMocks.eq,
  inArray: drizzleMocks.inArray,
}))

vi.mock('@/server/ids', () => ({
  newId: idMocks.newId,
}))

vi.mock('@/db/client', () => ({
  db: {
    select: dbMocks.select,
    delete: vi.fn(() => ({ where: dbMocks.deleteWhere })),
    insert: vi.fn((table) => {
      const tableName = table?.table ?? table
      if (tableName === 'agents') return { values: dbMocks.agentsValues }
      if (tableName === 'agentSkills') return { values: dbMocks.agentSkillsValues }
      if (tableName === 'projectMemories') return { values: dbMocks.projectMemoriesValues }
      if (tableName === 'conversations') return { values: dbMocks.conversationsValues }
      if (tableName === 'messages') return { values: dbMocks.messagesValues }
      if (tableName === 'artifacts') return { values: dbMocks.artifactsValues }
      if (tableName === 'cronJobs') return { values: dbMocks.cronJobsValues }
      if (tableName === 'webhookSubscriptions') return { values: dbMocks.webhookSubscriptionsValues }
      return { values: vi.fn() }
    }),
  },
  schema: {
    agents: { id: 'agents.id', name: 'agents.name', table: 'agents' },
    agentSkills: { id: 'agentSkills.id', name: 'agentSkills.name', table: 'agentSkills' },
    projectMemories: { id: 'projectMemories.id', type: 'projectMemories.type', content: 'projectMemories.content', table: 'projectMemories' },
    conversations: { id: 'conversations.id', title: 'conversations.title', table: 'conversations' },
    messages: { id: 'messages.id', table: 'messages' },
    artifacts: { id: 'artifacts.id', table: 'artifacts' },
    cronJobs: { id: 'cronJobs.id', name: 'cronJobs.name', table: 'cronJobs' },
    webhookSubscriptions: { id: 'webhookSubscriptions.id', path: 'webhookSubscriptions.path', table: 'webhookSubscriptions' },
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  dbMocks.select.mockImplementation(() => ({
    from: (table: { table: string }) => {
      if (table.table === 'projectMemories') {
        return Promise.resolve([{ id: 'pm_existing', type: 'decision', content: 'Same memory' }])
      }
      if (table.table === 'webhookSubscriptions') {
        return Promise.resolve([{ id: 'wh_existing', path: '/deploy' }])
      }
      return {
        where: () => {
          if (table.table === 'agents') return Promise.resolve([{ id: 'ag_existing', name: 'Existing Agent' }])
          if (table.table === 'agentSkills') return Promise.resolve([])
          if (table.table === 'cronJobs') return Promise.resolve([])
          if (table.table === 'conversations') return Promise.resolve([])
          return Promise.resolve([])
        },
      }
    },
  }))
  dbMocks.deleteWhere.mockResolvedValue(undefined)
  dbMocks.agentsValues.mockResolvedValue(undefined)
  dbMocks.agentSkillsValues.mockResolvedValue(undefined)
  dbMocks.projectMemoriesValues.mockResolvedValue(undefined)
  dbMocks.conversationsValues.mockResolvedValue(undefined)
  dbMocks.messagesValues.mockResolvedValue(undefined)
  dbMocks.artifactsValues.mockResolvedValue(undefined)
  dbMocks.cronJobsValues.mockResolvedValue(undefined)
  dbMocks.webhookSubscriptionsValues.mockResolvedValue(undefined)
})

function makePackage(overrides: Partial<InstancePackage> = {}): InstancePackage {
  return {
    manifest: {
      version: 1,
      exportedAt: 123,
      sourceFingerprint: 'fingerprint',
      agentCount: 0,
      skillCount: 0,
      memoryCount: 0,
      cronCount: 0,
      webhookCount: 0,
      conversationCount: 0,
      artifactCount: 0,
    },
    agents: [],
    skills: [],
    config: null,
    memories: [],
    cronJobs: [],
    webhooks: [],
    conversations: [],
    artifacts: [],
    ...overrides,
  }
}

describe('previewImport', () => {
  it('labels id, content, and path conflicts with specific reasons', async () => {
    const preview = await previewImport(makePackage({
      agents: [
        {
          id: 'ag_existing',
          name: 'Existing Agent',
          avatar: 'A',
          description: '',
          capabilities: [],
          systemPrompt: '',
          adapterName: 'custom',
          modelProvider: 'deepseek',
          modelId: 'deepseek-chat',
          toolNames: [],
          supportsVision: false,
        },
      ],
      memories: [
        { id: 'pm_1', type: 'decision', content: 'Same memory', tags: [] },
      ],
      webhooks: [
        {
          id: 'wh_1',
          name: 'Deploy hook',
          path: '/deploy',
          secret: 'secret',
          prompt: 'Handle deploy',
          skillIds: [],
          agentId: 'ag_1',
          conversationId: 'conv_1',
          enabled: true,
        },
      ],
    }))

    expect(preview.agents[0]).toMatchObject({
      status: 'conflict',
      conflictReason: 'id',
    })
    expect(preview.memories[0]).toMatchObject({
      status: 'conflict',
      conflictReason: 'content',
      existingName: 'pm_existing',
    })
    expect(preview.webhooks[0]).toMatchObject({
      status: 'conflict',
      conflictReason: 'path',
    })
  })
})

describe('executeImport', () => {
  it('imports an agent when a matching resolution is provided', async () => {
    const pkg = makePackage({
      agents: [
        {
          id: 'ag_custom',
          name: 'Custom Agent',
          avatar: 'C',
          description: 'Custom description',
          capabilities: ['code'],
          systemPrompt: 'Be useful',
          adapterName: 'codex',
          modelProvider: 'openai',
          modelId: 'gpt-5',
          toolNames: ['fs_read'],
          supportsVision: true,
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'ag_custom', type: 'agent', strategy: 'overwrite' },
    ])

    expect(result).toEqual({ imported: { agents: 1 }, skipped: 0, errors: [] })
    expect(dbMocks.agentsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'ag_custom',
        name: 'Custom Agent',
        isBuiltin: false,
      }),
    )
  })

  it('skips an agent when the matching resolution strategy is skip', async () => {
    const pkg = makePackage({
      agents: [
        {
          id: 'ag_skip',
          name: 'Skip Agent',
          avatar: 'S',
          description: '',
          capabilities: [],
          systemPrompt: '',
          adapterName: 'custom',
          modelProvider: 'deepseek',
          modelId: 'deepseek-chat',
          toolNames: [],
          supportsVision: false,
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'ag_skip', type: 'agent', strategy: 'skip' },
    ])

    expect(result).toEqual({ imported: {}, skipped: 1, errors: [] })
    expect(dbMocks.agentsValues).not.toHaveBeenCalled()
  })

  it('renames an agent by generating a new id and applying the requested name', async () => {
    const pkg = makePackage({
      agents: [
        {
          id: 'ag_existing',
          name: 'Existing Agent',
          avatar: 'A',
          description: '',
          capabilities: [],
          systemPrompt: '',
          adapterName: 'custom',
          modelProvider: 'deepseek',
          modelId: 'deepseek-chat',
          toolNames: [],
          supportsVision: false,
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'ag_existing', type: 'agent', strategy: 'rename', newName: 'Imported Agent' },
    ])

    expect(result).toEqual({ imported: { agents: 1 }, skipped: 0, errors: [] })
    expect(idMocks.newId).toHaveBeenCalledWith('ag')
    expect(dbMocks.deleteWhere).not.toHaveBeenCalled()
    expect(dbMocks.agentsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'ag_renamed',
        name: 'Imported Agent',
      }),
    )
  })

  it('deletes the existing agent before overwriting the same id', async () => {
    const pkg = makePackage({
      agents: [
        {
          id: 'ag_existing',
          name: 'Existing Agent',
          avatar: 'A',
          description: '',
          capabilities: [],
          systemPrompt: '',
          adapterName: 'custom',
          modelProvider: 'deepseek',
          modelId: 'deepseek-chat',
          toolNames: [],
          supportsVision: false,
        },
      ],
    })

    await executeImport(pkg, [
      { id: 'ag_existing', type: 'agent', strategy: 'overwrite' },
    ])

    expect(dbMocks.deleteWhere).toHaveBeenCalledWith({ op: 'eq', field: 'agents.id', value: 'ag_existing' })
  })

  it('imports memories and conversations with their messages', async () => {
    const pkg = makePackage({
      memories: [
        {
          id: 'pm_1',
          type: 'decision',
          content: 'Use AgentHub as the runtime shell.',
          tags: ['architecture'],
        },
      ],
      conversations: [
        {
          id: 'conv_1',
          title: 'Planning',
          mode: 'group',
          agentIds: ['ag_custom'],
          messages: [
            {
              id: 'msg_1',
              role: 'user',
              parts: [{ type: 'text', text: 'Plan this.' }],
              createdAt: 123,
            },
          ],
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'pm_1', type: 'memory', strategy: 'overwrite' },
      { id: 'conv_1', type: 'conversation', strategy: 'overwrite' },
    ])

    expect(result).toEqual({ imported: { memories: 1, conversations: 1, messages: 1 }, skipped: 0, errors: [] })
    expect(dbMocks.projectMemoriesValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'pm_1',
        type: 'decision',
        content: 'Use AgentHub as the runtime shell.',
      }),
    )
    expect(dbMocks.conversationsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'conv_1',
        title: 'Planning',
        mode: 'group',
      }),
    )
    expect(dbMocks.messagesValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'msg_1',
        conversationId: 'conv_1',
        status: 'complete',
      }),
    )
  })

  it('imports cron jobs and webhook subscriptions when resolutions allow them', async () => {
    const pkg = makePackage({
      cronJobs: [
        {
          id: 'cron_1',
          name: 'Daily plan',
          schedule: '0 9 * * *',
          prompt: 'Plan the day',
          skillIds: ['sk_1'],
          agentId: 'ag_1',
          conversationId: 'conv_1',
          enabled: true,
          lastRunAt: 100,
          lastRunStatus: 'success',
          nextRunAt: 200,
        },
      ],
      webhooks: [
        {
          id: 'wh_1',
          name: 'Deploy hook',
          path: '/deploy',
          secret: 'shared-secret',
          prompt: 'Handle deploy',
          skillIds: ['sk_1'],
          agentId: 'ag_1',
          conversationId: 'conv_1',
          enabled: true,
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'cron_1', type: 'cron', strategy: 'overwrite' },
      { id: 'wh_1', type: 'webhook', strategy: 'overwrite' },
    ])

    expect(result).toEqual({ imported: { cronJobs: 1, webhooks: 1 }, skipped: 0, errors: [] })
    expect(dbMocks.cronJobsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'cron_1',
        agentId: 'ag_1',
        conversationId: 'conv_1',
        enabled: true,
      }),
    )
    expect(dbMocks.webhookSubscriptionsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'wh_1',
        path: '/deploy',
        secret: 'shared-secret',
        prompt: 'Handle deploy',
      }),
    )
  })

  it('imports artifacts by parsing archived JSON content', async () => {
    const pkg = makePackage({
      artifacts: [
        {
          id: 'art_1',
          type: 'document',
          name: 'Report',
          content: JSON.stringify({ type: 'document', format: 'markdown', content: '# Report' }),
          conversationId: 'conv_1',
          version: 2,
          parentArtifactId: null,
          createdByAgentId: 'ag_1',
          createdAt: 123,
        },
      ],
    })

    const result = await executeImport(pkg, [
      { id: 'art_1', type: 'artifact', strategy: 'overwrite' },
    ])

    expect(result).toEqual({ imported: { artifacts: 1 }, skipped: 0, errors: [] })
    expect(dbMocks.artifactsValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'art_1',
        title: 'Report',
        content: { type: 'document', format: 'markdown', content: '# Report' },
        version: 2,
        createdByAgentId: 'ag_1',
      }),
    )
  })
})
