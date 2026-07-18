import { desc, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { buildHeuristicAgentConfigDraft } from '@/server/agent-draft-service'
import { routeToolInvocation } from '@/server/tool-router'
import { toolRegistry } from '@/server/tools/registry'
import { CapabilityCardSchema, type CapabilityCard } from '@/shared/roadmap-domain-contracts'

export interface ProjectCapabilityIndex {
  cards: CapabilityCard[]
  sourceSummary: {
    toolCount: number
    invocationCount: number
    draftCount: number
  }
}

export async function getProjectCapabilityIndex(projectId: string): Promise<ProjectCapabilityIndex> {
  const [project, invocations] = await Promise.all([
    db.query.projects.findFirst({ where: eq(schema.projects.id, projectId) }),
    db.query.toolInvocations.findMany({
      where: eq(schema.toolInvocations.projectId, projectId),
      orderBy: [desc(schema.toolInvocations.startedAt)],
      limit: 50,
    }),
  ])

  const draft = buildHeuristicAgentConfigDraft({
    intent: project?.goal ?? 'Create a bounded project helper agent.',
    followUp: 'Generate a draft only. Do not auto-create or execute the agent.',
  })

  const cards = [
    CapabilityCardSchema.parse({
      id: `agent-draft:${projectId}`,
      name: `Nuwa draft suggestion: ${draft.name}`,
      capabilityType: 'subagent',
      description: draft.description,
      stableInputs: ['project goal', 'user intent', 'tool preset'],
      clearOutputs: ['agent draft', 'role boundary', 'tool permissions'],
      recurrenceEvidence: [],
      confidence: 'medium',
      validation: 'Draft must be reviewed by a user before saving or queue assignment.',
    }),
    ...toolRegistry.list().map((tool) => toToolCapabilityCard(tool.name)),
    ...invocations.slice(0, 8).map((invocation) =>
      CapabilityCardSchema.parse({
        id: `tool-invocation:${invocation.id}`,
        name: `Tool receipt: ${invocation.toolName}`,
        capabilityType: 'tool',
        description: `${invocation.status} invocation with ${invocation.riskLevel} risk.`,
        stableInputs: ['tool name', 'input hash', 'project id'],
        clearOutputs: ['receipt', 'status', 'output hash', 'error'],
        recurrenceEvidence: [{ kind: 'tool_invocation', id: invocation.id }],
        confidence: invocation.status === 'complete' ? 'high' : invocation.status === 'running' ? 'medium' : 'low',
        validation: 'Receipt is read-only evidence from tool-gateway/tool-invocation-service.',
      }),
    ),
  ]

  return {
    cards,
    sourceSummary: {
      toolCount: toolRegistry.list().length,
      invocationCount: invocations.length,
      draftCount: 1,
    },
  }
}

function toToolCapabilityCard(toolName: string): CapabilityCard {
  const routed = routeToolInvocation(toolName)
  const policy = routed?.policy
  return CapabilityCardSchema.parse({
    id: `tool:${toolName}`,
    name: toolName,
    capabilityType: 'tool',
    description: routed?.tool.description ?? `Registered tool ${toolName}`,
    stableInputs: ['tool args schema', 'tool context', 'policy classification'],
    clearOutputs: ['ToolResult', 'tool invocation receipt'],
    recurrenceEvidence: [],
    confidence: policy?.approvalRequired ? 'medium' : 'high',
    validation: policy
      ? `${policy.sideEffectClass}; risk=${policy.riskLevel}; approvalRequired=${policy.approvalRequired}`
      : 'Tool must pass registry resolution before use.',
  })
}
