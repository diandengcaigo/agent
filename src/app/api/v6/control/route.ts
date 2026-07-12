import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  addContextSource,
  approveV6Action,
  assessV6Action,
  createV6Workflow,
  delegateV6Task,
  denyV6Action,
  escalateV6Action,
  pauseV6Workflow,
  recordV6TraceEvent,
  recordV6Usage,
  registerV6Agent,
  replayV6Run,
  resumeV6Workflow,
  seedV6ControlPlane,
  startV6Workflow,
  compensateV6Workflow,
} from '@/server/v6-control-plane'

const BodySchema = z.object({
  domain: z.enum(['agents', 'context', 'guard', 'replay', 'workflows', 'cost']),
  action: z.string().min(1),
  returnTo: z.string().default('/v6'),
  name: z.string().optional(),
  capabilities: z.string().optional(),
  trustLevel: z.string().optional(),
  taskId: z.string().optional(),
  fromAgentId: z.string().optional(),
  toAgentId: z.string().optional(),
  capabilityType: z.enum(['project', 'run', 'knowledge', 'memory']).optional(),
  content: z.string().optional(),
  metadata: z.string().optional(),
  type: z.string().optional(),
  resource: z.string().optional(),
  agentId: z.string().optional(),
  orgId: z.string().optional(),
  approver: z.string().optional(),
  denialReason: z.string().optional(),
  runId: z.string().optional(),
  eventType: z.string().optional(),
  parentId: z.string().optional(),
  input: z.string().optional(),
  output: z.string().optional(),
  resourceName: z.string().optional(),
  tenantId: z.string().optional(),
  projectId: z.string().optional(),
  usageAgentId: z.string().optional(),
  amount: z.string().optional(),
  cost: z.string().optional(),
})

async function parseBody(req: NextRequest): Promise<z.infer<typeof BodySchema> | null> {
  const contentType = req.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    const raw = await req.json().catch(() => null)
    const parsed = BodySchema.safeParse(raw)
    return parsed.success ? parsed.data : null
  }

  const formData = await req.formData().catch(() => null)
  if (!formData) return null
  const raw = Object.fromEntries(
    Array.from(formData.entries()).map(([key, value]) => [key, typeof value === 'string' ? value : '']),
  )
  const parsed = BodySchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export async function POST(req: NextRequest) {
  seedV6ControlPlane()
  const body = await parseBody(req)
  if (!body) {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 })
  }

  try {
    switch (body.domain) {
      case 'agents':
        await handleAgents(body)
        break
      case 'context':
        handleContext(body)
        break
      case 'guard':
        await handleGuard(body)
        break
      case 'replay':
        await handleReplay(body)
        break
      case 'workflows':
        await handleWorkflows(body)
        break
      case 'cost':
        handleCost(body)
        break
    }
    return NextResponse.redirect(new URL(body.returnTo, req.url))
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

async function handleAgents(body: z.infer<typeof BodySchema>) {
  if (body.action === 'register') {
    registerV6Agent(
      body.name ?? `Agent ${Date.now()}`,
      (body.capabilities ?? 'plan,review').split(',').map((item) => item.trim()).filter(Boolean),
      (body.trustLevel as 'low' | 'medium' | 'high' | 'untrusted') ?? 'low',
    )
    return
  }

  if (body.action === 'delegate') {
    const taskId = body.taskId ?? `task-${Date.now()}`
    const fromAgentId = body.fromAgentId ?? 'agent-1'
    const toAgentId = body.toAgentId ?? 'agent-2'
    delegateV6Task(taskId, fromAgentId, toAgentId, 'manual delegation')
  }
}

function handleContext(body: z.infer<typeof BodySchema>) {
  if (body.action === 'add-source') {
    const metadata = toRecord(safeJsonParse(body.metadata))
    addContextSource(
      body.capabilityType ?? 'knowledge',
      body.content ?? 'Demo context entry',
      metadata,
    )
  }
}

async function handleGuard(body: z.infer<typeof BodySchema>) {
  const input = toRecord(safeJsonParse(body.input))
  const action = {
    type: body.type ?? 'write',
    resource: body.resource ?? 'workspace',
    agentId: body.agentId ?? 'agent-demo',
    orgId: body.orgId ?? 'org-demo',
    input: input ?? {},
  }

  if (body.action === 'assess') {
    await assessV6Action(action)
  } else if (body.action === 'approve') {
    await approveV6Action(action, body.approver ?? 'operator')
  } else if (body.action === 'deny') {
    await denyV6Action(action, body.denialReason ?? 'manual deny')
  } else if (body.action === 'escalate') {
    await escalateV6Action(action)
  }
}

async function handleReplay(body: z.infer<typeof BodySchema>) {
  const event = {
    id: `evt-${Date.now()}`,
    runId: body.runId ?? 'v6-demo-run',
    type: body.eventType ?? 'manual.event',
    timestamp: new Date().toISOString(),
    parentId: body.parentId || undefined,
    input: toRecord(safeJsonParse(body.input)),
    output: toRecord(safeJsonParse(body.output)),
  }
  if (body.action === 'record') {
    recordV6TraceEvent(event)
  } else if (body.action === 'replay') {
    await replayV6Run(body.runId ?? 'v6-demo-run')
  }
}

function safeJsonParse(value?: string): unknown {
  if (!value || value.trim() === '') return undefined
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

function toRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined
  }
  return value as Record<string, unknown>
}

async function handleWorkflows(body: z.infer<typeof BodySchema>) {
  if (body.action === 'create') {
    createV6Workflow()
  } else if (body.action === 'start') {
    await startV6Workflow()
  } else if (body.action === 'pause') {
    pauseV6Workflow()
  } else if (body.action === 'resume') {
    resumeV6Workflow()
  } else if (body.action === 'compensate') {
    await compensateV6Workflow()
  }
}

function handleCost(body: z.infer<typeof BodySchema>) {
  if (body.action === 'record') {
    recordV6Usage(
      body.tenantId ?? 'tenant-demo',
      body.projectId ?? 'project-demo',
      body.usageAgentId ?? 'agent-demo',
      body.resourceName ?? 'llm',
      Number(body.amount ?? '0'),
      Number(body.cost ?? '0'),
    )
  }
}
