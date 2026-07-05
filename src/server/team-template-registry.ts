import { createAgentLifecycleSubject } from './agent-lifecycle-service'

export type TeamTemplateSummary = {
  id: string
  name: string
  description: string
  ownerId: string
  recommendedAgentIds: string[]
  workflowStages: string[]
  outcomeContract: string
  readinessRequirement: string
}

export type TeamTemplateInstantiateInput = {
  templateId: string
  teamName: string
  ownerId: string
  description?: string
  parentId?: string | null
}

const TEAM_TEMPLATES: TeamTemplateSummary[] = [
  {
    id: 'metagpt-golden-path',
    name: 'MetaGPT Golden Path',
    description: 'A research-to-delivery team template built from the MetaGPT control surface.',
    ownerId: 'paac-platform',
    recommendedAgentIds: ['ag_orchestrator', 'ag_pm', 'ag_designer', 'ag_frontend', 'ag_reviewer'],
    workflowStages: ['intake', 'planning', 'design', 'implementation', 'review', 'handover'],
    outcomeContract: 'A project can move from intake to review with explicit artifacts and handoff evidence.',
    readinessRequirement: 'Team charter, capability coverage, and review loop are all ready.',
  },
  {
    id: 'release-response-team',
    name: 'Release Response Team',
    description: 'A compact release team for rollback, incident response, and recovery.',
    ownerId: 'paac-platform',
    recommendedAgentIds: ['ag_orchestrator', 'ag_reviewer', 'ag_frontend'],
    workflowStages: ['detect', 'triage', 'rollback', 'verify', 'close'],
    outcomeContract: 'A release can be rolled back, verified, and closed with traceable evidence.',
    readinessRequirement: 'Rollback path, verifier, and state transfer bundle are prepared.',
  },
  {
    id: 'platform-ops-team',
    name: 'Platform Ops Team',
    description: 'An operations-oriented template for long-running governance and control work.',
    ownerId: 'paac-platform',
    recommendedAgentIds: ['ag_orchestrator', 'ag_reviewer'],
    workflowStages: ['observe', 'admit', 'govern', 'recover', 'summarize'],
    outcomeContract: 'Operational work stays bounded by budget, evidence, and recovery requirements.',
    readinessRequirement: 'Control surface, evidence, and recovery gates are active.',
  },
]

export function listTeamTemplates(): TeamTemplateSummary[] {
  return TEAM_TEMPLATES
}

export function getTeamTemplate(templateId: string): TeamTemplateSummary | null {
  return TEAM_TEMPLATES.find((template) => template.id === templateId) ?? null
}

export async function instantiateTeamTemplate(input: TeamTemplateInstantiateInput) {
  const template = getTeamTemplate(input.templateId)
  if (!template) {
    throw new Error(`Unknown team template: ${input.templateId}`)
  }

  const subject = await createAgentLifecycleSubject({
    subjectType: 'team',
    name: input.teamName.trim(),
    description: input.description?.trim() || template.description,
    ownerId: input.ownerId.trim() || template.ownerId,
    parentId: input.parentId ?? null,
    status: 'draft',
    stateTransferBundle: {
      kind: 'team_template_instance',
      templateId: template.id,
      templateName: template.name,
      recommendedAgentIds: template.recommendedAgentIds,
      workflowStages: template.workflowStages,
      outcomeContract: template.outcomeContract,
      readinessRequirement: template.readinessRequirement,
      instantiatedAt: Date.now(),
    },
  })

  return { template, subject }
}
