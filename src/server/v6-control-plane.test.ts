import { describe, expect, it } from 'vitest'

import {
  assessV6Action,
  createV6Workflow,
  getAgentNetworkSnapshot,
  getContextFabricSnapshot,
  getCostSnapshot,
  getV6GuardAssessments,
  getV6ReplayState,
  getWorkflowSnapshot,
  recordV6Usage,
  registerV6Agent,
  replayV6Run,
  startV6Workflow,
} from './v6-control-plane'

describe('v6 control plane', () => {
  it('exposes live snapshots for agent, context, workflow, replay, and cost surfaces', async () => {
    const agentsBefore = getAgentNetworkSnapshot().agents.length
    const registered = registerV6Agent(`Test Agent ${Date.now()}`, ['plan', 'execute'], 'medium')
    const agentsAfter = getAgentNetworkSnapshot().agents.length
    expect(agentsAfter).toBe(agentsBefore + 1)
    expect(registered.name).toContain('Test Agent')

    const contextSnapshot = getContextFabricSnapshot('Context')
    expect(contextSnapshot.sources.length).toBeGreaterThan(0)
    expect(contextSnapshot.results.length).toBeGreaterThan(0)

    const assessment = await assessV6Action({
      type: 'write',
      resource: 'workspace',
      agentId: registered.id,
      orgId: 'org-demo',
      input: { path: './workspace' },
    })
    expect(assessment.riskLevel).toBeDefined()
    expect(getV6GuardAssessments()[0]?.action.agentId).toBe(registered.id)

    const workflow = createV6Workflow()
    expect(getWorkflowSnapshot()?.id).toBe(workflow.id)
    await startV6Workflow()
    expect(getWorkflowSnapshot()?.status).toBe('completed')

    const replayOutputs = await replayV6Run('v6-demo-run')
    expect(replayOutputs.length).toBeGreaterThan(0)
    const replayState = await getV6ReplayState()
    expect(replayState.graph?.eventCount).toBeGreaterThan(0)

    recordV6Usage('tenant-test', 'project-test', 'agent-test', 'llm', 42, 1.5)
    const costSnapshot = getCostSnapshot('tenant-test', 'project-test', 'agent-test')
    expect(costSnapshot.records.some((record) => record.projectId === 'project-test')).toBe(true)
  })
})
