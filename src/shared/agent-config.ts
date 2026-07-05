import { z } from 'zod'

import type { AdapterName, ModelProvider } from './types'

export const AGENT_CONFIG_FILE_VERSION = 1

const AvatarSchema = z.string().trim().min(1).max(2048)
const ToolNameSchema = z.string().trim().min(1).max(64)
const CapabilitySchema = z.string().trim().min(1).max(32)
const NameSchema = z.string().trim().min(1).max(64)
const DescriptionSchema = z.string().trim().min(1).max(280)
const SystemPromptSchema = z.string().trim().min(1)
const ProviderSchema = z.enum(['anthropic', 'openai', 'deepseek', 'volcano-ark', 'openai-compatible'])
const AdapterSchema = z.enum(['custom', 'claude-code', 'codex'])

export const AgentConfigPayloadSchema = z
  .object({
    version: z.literal(AGENT_CONFIG_FILE_VERSION),
    agent: z.object({
      name: NameSchema,
      avatar: AvatarSchema.default('🤖'),
      description: DescriptionSchema,
      capabilities: z.array(CapabilitySchema).default([]),
      systemPrompt: SystemPromptSchema,
      adapterName: AdapterSchema.default('custom'),
      modelProvider: ProviderSchema.optional(),
      modelId: z.string().trim().min(1).optional(),
      toolNames: z.array(ToolNameSchema).default([]),
      mcpServerIds: z.array(z.string().trim().min(1)).default([]),
      workspacePathAllowlist: z.array(z.string().trim().min(1)).default([]),
      supportsVision: z.boolean().default(true),
      isOrchestrator: z.boolean().default(false),
      apiKey: z.string().nullable().optional(),
      apiBaseUrl: z.string().nullable().optional(),
    }),
  })
  .refine(
    (payload) => payload.agent.adapterName !== 'custom' || (payload.agent.modelProvider && payload.agent.modelId),
    { message: 'Custom agent config requires modelProvider and modelId' },
  )
  .refine(
    (payload) => payload.agent.adapterName === 'custom' || payload.agent.toolNames.length === 0,
    { message: 'SDK adapter config must not include custom toolNames' },
  )

export type AgentConfigPayload = z.infer<typeof AgentConfigPayloadSchema>

export type AgentConfigData = AgentConfigPayload['agent']

export function normalizeAgentAvatar(avatar?: string | null): string {
  const trimmed = avatar?.trim()
  return trimmed ? trimmed : '🤖'
}

export function isImageAvatar(value: string): boolean {
  return /^(?:https?:\/\/|data:|blob:|file:|\/api\/)/i.test(value.trim())
}

export function isOrchestratorConfig(agent: Pick<AgentConfigData, 'isOrchestrator'>): boolean {
  return agent.isOrchestrator
}

export function toConfigPayload(agent: AgentConfigData): AgentConfigPayload {
  return {
    version: AGENT_CONFIG_FILE_VERSION,
    agent,
  }
}

export function toModelProvider(
  value: AgentConfigData['modelProvider'],
): ModelProvider | undefined {
  return value
}

export function toAdapterName(value: AgentConfigData['adapterName']): AdapterName {
  return value
}
