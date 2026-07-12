import { describe, expect, it } from 'vitest'

import { LocalWorkflow3Adapter, TemporalWorkflow3Adapter } from './workflow3-adapter'

describe('workflow3 adapters', () => {
  it('runs the local adapter and compensation flow', async () => {
    const adapter = new LocalWorkflow3Adapter()
    const compensated: string[] = []

    const workflow = await adapter.startWorkflow('payment-flow', [
      {
        label: 'charge',
        input: { amount: 42 },
        handler: async (input) => ({ charged: input?.amount ?? 0 }),
        compensation: async () => {
          compensated.push('charge')
        },
      },
    ])

    expect(workflow.status).toBe('completed')
    expect(workflow.steps[0]?.status).toBe('completed')

    const rolledBack = await adapter.compensate(workflow.id)
    expect(rolledBack.status).toBe('compensated')
    expect(compensated).toEqual(['charge'])
  })

  it('keeps the temporal adapter functional via the local fallback', async () => {
    const adapter = new TemporalWorkflow3Adapter()
    const workflow = await adapter.startWorkflow('sync-flow', [
      {
        label: 'sync',
        input: { ok: true },
        handler: async (input) => ({ synced: input?.ok === true }),
      },
    ])

    expect(adapter.name).toBe('temporal-3')
    expect(workflow.status).toBe('completed')
    expect(workflow.steps[0]?.output).toEqual({ synced: true })
  })

  it('marks workflows as failed when a step has no handler', async () => {
    const adapter = new LocalWorkflow3Adapter()

    const workflow = await adapter.startWorkflow('broken-flow', [
      {
        label: 'broken',
        input: { ok: false },
      },
    ])

    expect(workflow.status).toBe('failed')
    expect(workflow.steps[0]?.status).toBe('failed')
    expect(workflow.error).toContain('No handler registered for workflow step: broken')
  })
})
