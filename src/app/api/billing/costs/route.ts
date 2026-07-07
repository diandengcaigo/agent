/**
 * Billing Costs API — V4 Beta.2
 *
 * Exposes REST endpoints for cost tracking:
 * - GET /api/billing/costs?projectId=&from=&to=  — Query cost records
 *
 * Uses in-memory storage for MVP; production would query a billing service.
 */

import { NextRequest, NextResponse } from 'next/server'

// ─── Types ──────────────────────────────────────────────────────────────────

interface CostRecord {
  id: string
  projectId: string
  provider: string
  model: string
  tokensInput: number
  tokensOutput: number
  costMicros: number
  currency: string
  timestamp: number
}

// ─── In-memory store ────────────────────────────────────────────────────────

const costRecords: CostRecord[] = [
  {
    id: 'cost_001',
    projectId: 'proj_default',
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    tokensInput: 1500,
    tokensOutput: 3200,
    costMicros: 84500,
    currency: 'USD',
    timestamp: Date.now() - 3600_000,
  },
  {
    id: 'cost_002',
    projectId: 'proj_default',
    provider: 'anthropic',
    model: 'claude-sonnet-4-20250514',
    tokensInput: 2800,
    tokensOutput: 5100,
    costMicros: 152300,
    currency: 'USD',
    timestamp: Date.now() - 7200_000,
  },
  {
    id: 'cost_003',
    projectId: 'proj_default',
    provider: 'openai',
    model: 'gpt-4o',
    tokensInput: 4200,
    tokensOutput: 1800,
    costMicros: 108000,
    currency: 'USD',
    timestamp: Date.now() - 86_400_000,
  },
]

// ─── GET /api/billing/costs ─────────────────────────────────────────────────

/**
 * Query cost records, optionally filtered by project, date range.
 *
 * Query parameters:
 * - projectId (optional): Filter by project ID
 * - from (optional): ISO date string — earliest timestamp (inclusive)
 * - to (optional): ISO date string — latest timestamp (inclusive)
 *
 * Responses:
 * - 200: Array of cost records with summary
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const projectId = searchParams.get('projectId')
  const from = searchParams.get('from')
  const to = searchParams.get('to')

  let filtered = costRecords

  if (projectId) {
    filtered = filtered.filter((r) => r.projectId === projectId)
  }

  if (from) {
    const fromMs = new Date(from).getTime()
    if (!isNaN(fromMs)) {
      filtered = filtered.filter((r) => r.timestamp >= fromMs)
    }
  }

  if (to) {
    const toMs = new Date(to).getTime()
    if (!isNaN(toMs)) {
      filtered = filtered.filter((r) => r.timestamp <= toMs)
    }
  }

  // Summary statistics
  const totalCostMicros = filtered.reduce((sum, r) => sum + r.costMicros, 0)
  const totalTokensInput = filtered.reduce((sum, r) => sum + r.tokensInput, 0)
  const totalTokensOutput = filtered.reduce((sum, r) => sum + r.tokensOutput, 0)

  return NextResponse.json({
    success: true,
    costs: filtered,
    summary: {
      totalCostMicros,
      totalCostDisplay: `$${(totalCostMicros / 1_000_000).toFixed(6)}`,
      totalTokensInput,
      totalTokensOutput,
      totalTokens: totalTokensInput + totalTokensOutput,
      recordCount: filtered.length,
    },
  })
}
