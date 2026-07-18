import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { AgentServiceError, createCustomAgent, listAgentsOrdered } from '@/server/agent-service'

export async function GET() {
  const agents = await listAgentsOrdered()
  return NextResponse.json({ agents })
}

const CreateBody = z
  .object({
    name: z.string().min(1).max(64),
    avatar: z.string().max(2048).optional(),
    description: z.string().min(1).max(280),
    capabilities: z.array(z.string()).default([]),
    systemPrompt: z.string().min(1),
    adapterName: z.enum(['custom', 'claude-code', 'codex']).default('custom'),
    modelProvider: z
      .enum(['anthropic', 'openai', 'deepseek', 'volcano-ark', 'openai-compatible'])
      .optional(),
    modelId: z.string().min(1).optional(),
    toolNames: z.array(z.string()).default([]),
    workspacePathAllowlist: z.array(z.string()).default([]),
    supportsVision: z.boolean().optional(),
    apiKey: z.string().nullable().optional(),
    apiBaseUrl: z.string().nullable().optional(),
    mcpServerIds: z.array(z.string()).default([]),
    isOrchestrator: z.boolean().optional(),
    skillIds: z.array(z.string()).default([]),
  })
  .refine(
    (d) => d.adapterName !== 'custom' || (d.modelProvider && d.modelId),
    { message: 'Custom adapter requires modelProvider and modelId' },
  )

export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const agent = await createCustomAgent({
      ...parsed.data,
    })
    return NextResponse.json({ agent }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof AgentServiceError && err.code === 'AGENT_CREATE_VALIDATION'
        ? 400
        : err instanceof AgentServiceError
          ? 500
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
