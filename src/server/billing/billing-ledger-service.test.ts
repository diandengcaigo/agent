import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let tempDataDir: string
let oldDataDir: string | undefined

async function loadBillingLedgerService() {
  vi.resetModules()
  return import('./billing-ledger-service')
}

describe('billing ledger service', () => {
  beforeEach(() => {
    tempDataDir = mkdtempSync(path.join(os.tmpdir(), 'agenthub-billing-ledger-'))
    oldDataDir = process.env.AGENTHUB_DATA_DIR
    process.env.AGENTHUB_DATA_DIR = tempDataDir
  })

  afterEach(() => {
    if (oldDataDir === undefined) delete process.env.AGENTHUB_DATA_DIR
    else process.env.AGENTHUB_DATA_DIR = oldDataDir
    try {
      rmSync(tempDataDir, { recursive: true, force: true })
    } catch {
      // SQLite may keep the file open briefly on Windows; best-effort cleanup only.
    }
  })

  it('persists budgets and seeded cost records across module reloads', async () => {
    const service = await loadBillingLedgerService()

    const created = await service.createBillingBudget({
      projectId: 'proj-ledger',
      name: 'Ledger Budget',
      limitMicros: 12_000_000,
      period: 'monthly',
      alertThreshold: 75,
      enabled: true,
    })

    const updated = await service.patchBillingBudget({
      id: created.id,
      name: 'Ledger Budget v2',
      limitMicros: 14_000_000,
      enabled: false,
    })

    expect(updated.name).toBe('Ledger Budget v2')
    expect(updated.limitMicros).toBe(14_000_000)
    expect(updated.enabled).toBe(false)

    const costs = await service.listBillingCosts({ projectId: 'proj_default' })
    expect(costs.summary.recordCount).toBe(3)
    expect(costs.summary.totalCostMicros).toBe(344_800)
    expect(costs.costs.map((record) => record.id)).toEqual(['cost_001', 'cost_002', 'cost_003'])

    const reloaded = await loadBillingLedgerService()
    const budgets = await reloaded.listBillingBudgets('proj-ledger')

    expect(budgets.total).toBe(1)
    expect(budgets.budgets[0]).toMatchObject({
      id: created.id,
      projectId: 'proj-ledger',
      name: 'Ledger Budget v2',
      limitMicros: 14_000_000,
      enabled: false,
    })
  })
})
