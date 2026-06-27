import { beforeEach, describe, it, expect, vi } from 'vitest'
import {
  sanitizeAgent,
  ExportOptionsSchema,
  exportInstance,
  gatherConversations,
  gatherCronJobs,
  gatherWebhooks,
  packArchive,
} from './instance-export-service'
import type { InstancePackage } from './instance-export-service'

const dbMocks = vi.hoisted(() => ({
  agentsFindMany: vi.fn(),
  agentSkillsFindMany: vi.fn(),
  appSettingsFindFirst: vi.fn(),
  projectMemoriesFindMany: vi.fn(),
  cronJobsFindMany: vi.fn(),
  webhookSubscriptionsFindMany: vi.fn(),
  conversationsFindMany: vi.fn(),
  messagesFindMany: vi.fn(),
  artifactsFindMany: vi.fn(),
}))

const drizzleMocks = vi.hoisted(() => ({
  eq: vi.fn((field, value) => ({ op: 'eq', field, value })),
  inArray: vi.fn((field, values) => ({ op: 'inArray', field, values })),
  asc: vi.fn((field) => ({ op: 'asc', field })),
}))

vi.mock('drizzle-orm', () => ({
  eq: drizzleMocks.eq,
  inArray: drizzleMocks.inArray,
}))

vi.mock('@/db/client', () => ({
  db: {
    query: {
      agents: { findMany: dbMocks.agentsFindMany },
      agentSkills: { findMany: dbMocks.agentSkillsFindMany },
      appSettings: { findFirst: dbMocks.appSettingsFindFirst },
      projectMemories: { findMany: dbMocks.projectMemoriesFindMany },
      cronJobs: { findMany: dbMocks.cronJobsFindMany },
      webhookSubscriptions: { findMany: dbMocks.webhookSubscriptionsFindMany },
      conversations: { findMany: dbMocks.conversationsFindMany },
      messages: { findMany: dbMocks.messagesFindMany },
      artifacts: { findMany: dbMocks.artifactsFindMany },
    },
  },
  schema: {
    conversations: { id: 'conversations.id' },
    messages: { conversationId: 'messages.conversationId', createdAt: 'messages.createdAt' },
    artifacts: { conversationId: 'artifacts.conversationId' },
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  dbMocks.agentsFindMany.mockResolvedValue([])
  dbMocks.agentSkillsFindMany.mockResolvedValue([])
  dbMocks.appSettingsFindFirst.mockResolvedValue(null)
  dbMocks.projectMemoriesFindMany.mockResolvedValue([])
  dbMocks.cronJobsFindMany.mockResolvedValue([])
  dbMocks.webhookSubscriptionsFindMany.mockResolvedValue([])
  dbMocks.conversationsFindMany.mockResolvedValue([])
  dbMocks.messagesFindMany.mockResolvedValue([])
  dbMocks.artifactsFindMany.mockResolvedValue([])
  drizzleMocks.asc.mockClear()
})

// ====== sanitizeAgent ======

describe('sanitizeAgent', () => {
  it('strips apiKey and apiBaseUrl', () => {
    const exported = sanitizeAgent({
      id: 'ag_test', name: 'Test', avatar: '🧪',
      description: 'Test', capabilities: ['test'],
      systemPrompt: 'Hi', adapterName: 'custom',
      modelProvider: 'openai', modelId: 'gpt-4',
      toolNames: ['bash'], supportsVision: false,
      apiKey: 'sk-secret-1234',
      apiBaseUrl: 'https://secret.example.com',
      isBuiltin: false, isOrchestrator: false,
      createdAt: 0, updatedAt: 0,
    })
    expect(exported).not.toHaveProperty('apiKey')
    expect(exported).not.toHaveProperty('apiBaseUrl')
    expect(exported).not.toHaveProperty('isBuiltin')
    expect(exported).not.toHaveProperty('createdAt')
    expect(exported).not.toHaveProperty('updatedAt')
  })

  it('preserves business fields', () => {
    const exported = sanitizeAgent({
      id: 'ag_test', name: 'Test Agent', avatar: '🧪',
      description: 'A test', capabilities: ['test', 'demo'],
      systemPrompt: 'You are helpful.', adapterName: 'custom',
      modelProvider: 'deepseek', modelId: 'deepseek-v4',
      toolNames: ['bash', 'fs_read'], supportsVision: true,
      apiKey: null, apiBaseUrl: null,
      isBuiltin: false, isOrchestrator: false,
      createdAt: 0, updatedAt: 0,
    })
    expect(exported.id).toBe('ag_test')
    expect(exported.name).toBe('Test Agent')
    expect(exported.avatar).toBe('🧪')
    expect(exported.description).toBe('A test')
    expect(exported.capabilities).toEqual(['test', 'demo'])
    expect(exported.systemPrompt).toBe('You are helpful.')
    expect(exported.adapterName).toBe('custom')
    expect(exported.modelProvider).toBe('deepseek')
    expect(exported.modelId).toBe('deepseek-v4')
    expect(exported.toolNames).toEqual(['bash', 'fs_read'])
    expect(exported.supportsVision).toBe(true)
  })

  it('defaults missing fields', () => {
    const exported = sanitizeAgent({
      id: 'ag_minimal', name: 'Minimal',
      isBuiltin: false, isOrchestrator: false,
      createdAt: 0, updatedAt: 0,
    })
    expect(exported.avatar).toBe('🤖')
    expect(exported.description).toBe('')
    expect(exported.capabilities).toEqual([])
    expect(exported.systemPrompt).toBe('')
    expect(exported.adapterName).toBe('custom')
    expect(exported.modelProvider).toBe('deepseek')
    expect(exported.modelId).toBe('deepseek-chat')
    expect(exported.toolNames).toEqual([])
    expect(exported.supportsVision).toBe(false)
  })
})

// ====== ExportOptionsSchema ======

describe('ExportOptionsSchema', () => {
  it('accepts valid minimal options', () => {
    const result = ExportOptionsSchema.safeParse({})
    expect(result.success).toBe(true)
  })

  it('accepts valid agent IDs', () => {
    const result = ExportOptionsSchema.safeParse({
      agentIds: ['ag_123', 'ag_456'],
    })
    expect(result.success).toBe(true)
  })

  it('rejects invalid agentId prefix', () => {
    const result = ExportOptionsSchema.safeParse({
      agentIds: ['invalid_id', 'ag_123'],
    })
    expect(result.success).toBe(false)
  })

  it('rejects includeArtifacts without conversationIds', () => {
    const result = ExportOptionsSchema.safeParse({
      includeArtifacts: true,
    })
    expect(result.success).toBe(false)
  })

  it('accepts includeArtifacts with conversationIds', () => {
    const result = ExportOptionsSchema.safeParse({
      includeArtifacts: true,
      conversationIds: ['conv_123'],
    })
    expect(result.success).toBe(true)
  })

  it('accepts all optional fields', () => {
    const result = ExportOptionsSchema.safeParse({
      agentIds: ['ag_001'],
      skillIds: ['sk_001'],
      includeMemories: true,
      includeCronJobs: true,
      includeWebhooks: true,
      includeConfig: false,
      conversationIds: ['conv_001'],
      includeArtifacts: true,
    })
    expect(result.success).toBe(true)
  })
})

// ====== packArchive ======

describe('packArchive', () => {
  it('produces a gzip buffer containing the package JSON', async () => {
    const { gunzipSync } = await import('zlib')
    const pkg: InstancePackage = {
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
    }

    const buffer = await packArchive(pkg)
    const unpacked = JSON.parse(gunzipSync(buffer).toString('utf8'))

    expect(buffer.length).toBeGreaterThan(0)
    expect(unpacked).toEqual(pkg)
  })
})

// ====== exportInstance ======

describe('exportInstance', () => {
  it('defaults to exporting only non-builtin agents without secrets', async () => {
    dbMocks.agentsFindMany.mockResolvedValue([
      {
        id: 'ag_builtin',
        name: 'Builtin',
        isBuiltin: true,
        apiKey: 'builtin-secret',
        apiBaseUrl: 'https://builtin.example.com',
      },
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
        isBuiltin: false,
        apiKey: 'custom-secret',
        apiBaseUrl: 'https://custom.example.com',
      },
    ])

    const { pkg, buffer } = await exportInstance(ExportOptionsSchema.parse({}))

    expect(buffer.length).toBeGreaterThan(0)
    expect(pkg.manifest.agentCount).toBe(1)
    expect(pkg.agents).toEqual([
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
    ])
    expect(pkg.agents[0]).not.toHaveProperty('apiKey')
    expect(pkg.agents[0]).not.toHaveProperty('apiBaseUrl')
  })
})

// ====== gatherConversations ======

describe('gatherConversations', () => {
  it('requests messages in ascending createdAt order for stable archives', async () => {
    dbMocks.conversationsFindMany.mockResolvedValue([
      {
        id: 'conv_1',
        title: 'Conversation',
        mode: 'group',
        agentIds: ['ag_1'],
      },
    ])

    await gatherConversations(['conv_1'], false)

    expect(dbMocks.messagesFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: expect.any(Function),
      }),
    )

    const orderBy = dbMocks.messagesFindMany.mock.calls[0][0].orderBy
    expect(orderBy({ createdAt: 'messages.createdAt' }, { asc: drizzleMocks.asc })).toEqual([
      { op: 'asc', field: 'messages.createdAt' },
    ])
  })
})

// ====== gatherCronJobs / gatherWebhooks ======

describe('gatherCronJobs', () => {
  it('exports fields required to recreate cron jobs', async () => {
    dbMocks.cronJobsFindMany.mockResolvedValue([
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
    ])

    await expect(gatherCronJobs()).resolves.toEqual([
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
    ])
  })
})

describe('gatherWebhooks', () => {
  it('exports fields required to recreate webhook subscriptions', async () => {
    dbMocks.webhookSubscriptionsFindMany.mockResolvedValue([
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
    ])

    await expect(gatherWebhooks()).resolves.toEqual([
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
    ])
  })
})
