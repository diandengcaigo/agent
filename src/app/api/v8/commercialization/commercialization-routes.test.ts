import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
 
let tempDataDir: string
let oldDataDir: string | undefined

async function loadCommercializationModules() {
  vi.resetModules()
  const goldenPath = await import('@/server/golden-path-service')
  const commercialization = await import('./route')
  const settlements = await import('./settlements/route')
  const settlementPatch = await import('./settlements/[id]/route')
  const budgets = await import('./budgets/route')
  const budgetPatch = await import('./budgets/[id]/route')

  return {
    createGoldenPathProject: goldenPath.createGoldenPathProject,
    getCommercialization: commercialization.GET,
    listCommercialSettlements: settlements.GET,
    createCommercialSettlement: settlements.POST,
    patchCommercialSettlement: settlementPatch.PATCH,
    listCommercialBudgets: budgets.GET,
    createCommercialBudget: budgets.POST,
    patchCommercialBudget: budgetPatch.PATCH,
  }
}

describe('commercialization api routes', () => {
  beforeEach(() => {
    tempDataDir = mkdtempSync(path.join(os.tmpdir(), 'agenthub-commercialization-'))
    oldDataDir = process.env.AGENTHUB_DATA_DIR
    process.env.AGENTHUB_DATA_DIR = tempDataDir
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,commercializationWrites=true'
    resetV8FeatureFlags()
  })

  afterEach(() => {
    if (oldDataDir === undefined) delete process.env.AGENTHUB_DATA_DIR
    else process.env.AGENTHUB_DATA_DIR = oldDataDir
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
    try {
      rmSync(tempDataDir, { recursive: true, force: true })
    } catch {
      // SQLite may keep a handle open briefly on Windows; best-effort cleanup only.
    }
  })

  it('returns a controlled unavailable response when the feature is disabled', async () => {
    const { getCommercialization } = await loadCommercializationModules()
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()

    const response = await getCommercialization(
      new Request('http://localhost/api/v8/commercialization?orgId=org-disabled&projectId=proj-disabled'),
    )

    expect(response.status).toBe(404)
  })

  it('reads, creates, and updates org-scoped commercialization records', async () => {
    const {
      createGoldenPathProject,
      getCommercialization,
      listCommercialSettlements,
      createCommercialSettlement,
      patchCommercialSettlement,
      listCommercialBudgets,
      createCommercialBudget,
      patchCommercialBudget,
    } = await loadCommercializationModules()

    const seed = await createGoldenPathProject({
      name: 'WP10 Commercialization POC Project',
      goal: 'Validate settlement, cost, and budget evidence from the commercialization surface.',
      createdBy: 'local-user',
    })

    const scopeHeaders = {
      'content-type': 'application/json',
      'x-org-id': seed.project.ownerId,
      'x-project-id': seed.project.id,
      'x-org-role': 'admin',
    }

    const viewResponse = await getCommercialization(
      new Request(
        `http://localhost/api/v8/commercialization?orgId=${encodeURIComponent(seed.project.ownerId)}&projectId=${encodeURIComponent(seed.project.id)}&role=admin`,
        { headers: scopeHeaders },
      ),
    )
    expect(viewResponse.status).toBe(200)
    const viewBody = (await viewResponse.json()) as {
      view: {
        scope: { organizationId: string; projectId: string }
        summary: { settlementCount: number; totalBudgetUsagePercent: number }
      }
    }
    expect(viewBody.view.scope.organizationId).toBe(seed.project.ownerId)
    expect(viewBody.view.scope.projectId).toBe(seed.project.id)

    const settlementCreateResponse = await createCommercialSettlement(
      new Request('http://localhost/api/v8/commercialization/settlements', {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: seed.project.ownerId,
          projectId: seed.project.id,
          role: 'admin',
          partnerName: 'Delivery Partner',
          usageWindowStartAt: Date.now() - 3_600_000,
          usageWindowEndAt: Date.now(),
          usageUnits: 12,
          currency: 'USD',
          amountMicros: 4_200_000,
          status: 'issued',
        }),
      }),
    )
    expect(settlementCreateResponse.status).toBe(201)
    const settlementCreateBody = (await settlementCreateResponse.json()) as {
      settlement: { id: string; organizationId: string | null; projectId: string | null; status: string }
      auditEventId: string
    }
    expect(settlementCreateBody.settlement.organizationId).toBe(seed.project.ownerId)
    expect(settlementCreateBody.settlement.projectId).toBe(seed.project.id)

    const settlementListResponse = await listCommercialSettlements(
      new Request(
        `http://localhost/api/v8/commercialization/settlements?orgId=${encodeURIComponent(seed.project.ownerId)}&projectId=${encodeURIComponent(seed.project.id)}&role=admin`,
        { headers: scopeHeaders },
      ),
    )
    expect(settlementListResponse.status).toBe(200)
    const settlementListBody = (await settlementListResponse.json()) as { settlements: Array<{ id: string }> }
    expect(settlementListBody.settlements.some((settlement) => settlement.id === settlementCreateBody.settlement.id)).toBe(true)

    const settlementPatchResponse = await patchCommercialSettlement(
      new Request(`http://localhost/api/v8/commercialization/settlements/${settlementCreateBody.settlement.id}`, {
        method: 'PATCH',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: seed.project.ownerId,
          projectId: seed.project.id,
          role: 'admin',
          status: 'settled',
          settledAt: Date.now(),
        }),
      }),
      { params: Promise.resolve({ id: settlementCreateBody.settlement.id }) },
    )
    expect(settlementPatchResponse.status).toBe(200)

    const budgetCreateResponse = await createCommercialBudget(
      new Request('http://localhost/api/v8/commercialization/budgets', {
        method: 'POST',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: seed.project.ownerId,
          projectId: seed.project.id,
          role: 'admin',
          name: 'Commercialization Budget',
          limitMicros: 10_000_000,
          period: 'monthly',
          alertThreshold: 80,
          enabled: true,
        }),
      }),
    )
    expect(budgetCreateResponse.status).toBe(201)
    const budgetCreateBody = (await budgetCreateResponse.json()) as { budget: { id: string; projectId: string } }
    expect(budgetCreateBody.budget.projectId).toBe(seed.project.id)

    const budgetListResponse = await listCommercialBudgets(
      new Request(
        `http://localhost/api/v8/commercialization/budgets?orgId=${encodeURIComponent(seed.project.ownerId)}&projectId=${encodeURIComponent(seed.project.id)}&role=admin`,
        { headers: scopeHeaders },
      ),
    )
    expect(budgetListResponse.status).toBe(200)
    const budgetListBody = (await budgetListResponse.json()) as { budgets: Array<{ id: string }> }
    expect(budgetListBody.budgets.some((budget) => budget.id === budgetCreateBody.budget.id)).toBe(true)

    const budgetPatchResponse = await patchCommercialBudget(
      new Request(`http://localhost/api/v8/commercialization/budgets/${budgetCreateBody.budget.id}`, {
        method: 'PATCH',
        headers: scopeHeaders,
        body: JSON.stringify({
          organizationId: seed.project.ownerId,
          projectId: seed.project.id,
          role: 'admin',
          name: 'Commercialization Budget v2',
          limitMicros: 12_000_000,
          period: 'monthly',
          enabled: true,
        }),
      }),
      { params: Promise.resolve({ id: budgetCreateBody.budget.id }) },
    )
    expect(budgetPatchResponse.status).toBe(200)
  })
})
