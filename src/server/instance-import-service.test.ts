import { beforeEach, describe, expect, it, vi } from 'vitest'

import { executeImport } from './instance-import-service'
import type { InstancePackage } from './instance-export-service'

const dbMocks = vi.hoisted(() => ({
  agentsValues: vi.fn(),
  agentSkillsValues: vi.fn(),
  projectMemoriesValues: vi.fn(),
  conversationsValues: vi.fn(),
  messagesValues: vi.fn(),
}))

vi.mock('@/db/client', () => ({
  db: {
    insert: vi.fn((table) => {
      if (table === 'agents') return { values: dbMocks.agentsValues }
      if (table === 'agentSkills') return { values: dbMocks.agentSkillsValues }
      if (table === 'projectMemories') return { values: dbMocks.projectMemoriesValues }
      if (table === 'conversations') return { values: dbMocks.conversationsValues }
      if (table === 'messages') return { values: dbMocks.messagesValues }
      return { values: vi.fn() }
    }),
  },
  schema: {
    agents: 'agents',
    agentSkills: 'agentSkills',
    projectMemories: 'projectMemories',
    conversations: 'conversations',
    messages: 'messages',
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  dbMocks.agentsValues.mockResolvedValue(undefined)
  dbMocks.agentSkillsValues.mockResolvedValue(undefined)
  dbMocks.projectMemoriesValues.mockResolvedValue(undefined)
  dbMocks.conversationsValues.mockResolvedValue(undefined)
  dbMocks.messagesValues.mockResolvedValue(undefined)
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
})
