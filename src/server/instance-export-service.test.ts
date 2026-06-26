import { describe, it, expect } from 'vitest'
import {
  sanitizeAgent,
  ExportOptionsSchema,
} from './instance-export-service'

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
