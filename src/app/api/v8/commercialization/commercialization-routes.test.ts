import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { createGoldenPathProject } from '@/server/golden-path-service'

import { GET as getCommercialization } from './route'
import { GET as listCommercialSettlements, POST as createCommercialSettlement } from './settlements/route'
import { PATCH as patchCommercialSettlement } from './settlements/[id]/route'
import { GET as listCommercialBudgets, POST as createCommercialBudget } from './budgets/route'
import { PATCH as patchCommercialBudget } from './budgets/[id]/route'

describe('commercialization api routes', () => {
  beforeEach(() => {
    process.env.AGENTHUB_V8_FEATURES = 'commercializationEnabled=true,commercializationWrites=true'
    resetV8FeatureFlags()
  })

  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()
  })

  it('returns a controlled unavailable response when the feature is disabled', async () => {
    delete process.env.AGENTHUB_V8_FEATURES
    resetV8FeatureFlags()

    const response = await getCommercialization(
      new Request('http://localhost/api/v8/commercialization?orgId=org-disabled&projectId=proj-disabled'),
    )

    expect(response.status).toBe(404)
  })

  it('reads, creates, and updates org-scoped commercialization records', async () => {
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
