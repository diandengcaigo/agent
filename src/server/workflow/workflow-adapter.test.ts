import { describe, expect, it } from 'vitest'

import { LocalWorkflowAdapter, TemporalWorkflowAdapter } from './workflow-adapter'

describe('workflow adapters', () => {
  it('runs the local adapter end to end', async () => {
    const adapter = new LocalWorkflowAdapter()
    adapter.registerStepHandler('prepare', async (step) => {
      return { input: step.input, ok: true }
    })

    const workflow = await adapter.createWorkflow('run-1', [
      { type: 'action', label: 'prepare', input: { id: 1 } },
    ])

    await adapter.startWorkflow(workflow.id)
    const status = await adapter.getStatus(workflow.id)

    expect(status.status).toBe('completed')
    expect(status.steps[0]?.status).toBe('completed')
    expect(status.steps[0]?.output).toEqual({ input: { id: 1 }, ok: true })
  })

  it('keeps the temporal adapter functional via the local fallback', async () => {
    const adapter = new TemporalWorkflowAdapter()
    adapter.registerStepHandler('prepare', async (step) => {
      return { input: step.input, ok: true }
    })

    const workflow = await adapter.createWorkflow('run-2', [
      { type: 'action', label: 'prepare', input: { id: 2 } },
    ])

    await adapter.startWorkflow(workflow.id)
    const status = await adapter.getStatus(workflow.id)

    expect(adapter.name).toBe('temporal')
    expect(status.status).toBe('completed')
    expect(status.steps[0]?.status).toBe('completed')
  })
})
