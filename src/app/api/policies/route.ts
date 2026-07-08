/**
 * Policy Management API — V4 Beta.2
 *
 * Exposes REST endpoints for policy lifecycle:
 * - GET    /api/policies          — List all policies
 * - POST   /api/policies          — Create a new policy
 * - DELETE /api/policies/:id      — Delete a policy by ID
 *
 * Uses in-memory storage for MVP; production would use a database.
 */

import { NextRequest, NextResponse } from 'next/server'

// ─── Types ──────────────────────────────────────────────────────────────────

interface Policy {
  id: string
  name: string
  description: string
  riskLevel: 'low' | 'medium' | 'high'
  approvalRequired: boolean
  sideEffectClass: string
  patterns: string[]
  enabled: boolean
  createdAt: number
  updatedAt: number
}

interface CreatePolicyInput {
  name: string
  description?: string
  riskLevel: 'low' | 'medium' | 'high'
  approvalRequired?: boolean
  sideEffectClass?: string
  patterns?: string[]
  enabled?: boolean
}

// ─── In-memory store ────────────────────────────────────────────────────────

const policies: Map<string, Policy> = new Map()

// Seed a default policy for demo purposes
policies.set('pol_default', {
  id: 'pol_default',
  name: 'Default Dependency Policy',
  description: 'Requires approval for dependency manifest modifications',
  riskLevel: 'high',
  approvalRequired: true,
  sideEffectClass: 'workspace_write',
  patterns: ['package.json', 'pnpm-lock.yaml', 'package-lock.json', 'yarn.lock', '.npmrc'],
  enabled: true,
  createdAt: Date.now(),
  updatedAt: Date.now(),
})

// ─── Helpers ────────────────────────────────────────────────────────────────

function generateId(): string {
  return `pol_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function validateCreateInput(input: unknown): CreatePolicyInput {
  const obj = input as Record<string, unknown>
  if (!obj || typeof obj !== 'object') {
    throw new Error('Request body is required')
  }
  if (!obj.name || typeof obj.name !== 'string' || !obj.name.trim()) {
    throw new Error('Field "name" is required and must be a non-empty string')
  }
  const riskLevel = obj.riskLevel as string
  if (!riskLevel || !['low', 'medium', 'high'].includes(riskLevel)) {
    throw new Error('Field "riskLevel" must be one of: low, medium, high')
  }
  return {
    name: obj.name.trim(),
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    riskLevel: riskLevel as 'low' | 'medium' | 'high',
    approvalRequired: typeof obj.approvalRequired === 'boolean' ? obj.approvalRequired : true,
    sideEffectClass: typeof obj.sideEffectClass === 'string' ? obj.sideEffectClass : 'unknown',
    patterns: Array.isArray(obj.patterns) ? obj.patterns.filter((p): p is string => typeof p === 'string') : [],
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
  }
}

// ─── GET /api/policies ──────────────────────────────────────────────────────

/**
 * List all policies.
 *
 * Query parameters:
 * - enabled (optional): 'true' to return only enabled policies
 *
 * Responses:
 * - 200: Array of policies
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const enabledOnly = searchParams.get('enabled') === 'true'

  const all = Array.from(policies.values())
  const result = enabledOnly ? all.filter((p) => p.enabled) : all

  return NextResponse.json({
    success: true,
    policies: result,
    total: result.length,
  })
}

// ─── POST /api/policies ─────────────────────────────────────────────────────

/**
 * Create a new policy.
 *
 * Request body (JSON):
 * ```json
 * {
 *   "name": "string (required)",
 *   "description": "string (optional)",
 *   "riskLevel": "low | medium | high (required)",
 *   "approvalRequired": "boolean (default: true)",
 *   "sideEffectClass": "string (default: 'unknown')",
 *   "patterns": ["string[] (optional)"],
 *   "enabled": "boolean (default: true)"
 * }
 * ```
 *
 * Responses:
 * - 201: Policy created
 * - 400: Invalid input
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json()
    const input = validateCreateInput(body)

    const now = Date.now()
    const policy: Policy = {
      id: generateId(),
      name: input.name,
      description: input.description ?? '',
      riskLevel: input.riskLevel,
      approvalRequired: input.approvalRequired ?? true,
      sideEffectClass: input.sideEffectClass ?? 'unknown',
      patterns: input.patterns ?? [],
      enabled: input.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    }

    policies.set(policy.id, policy)

    return NextResponse.json(
      { success: true, policy },
      { status: 201 },
    )
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 },
    )
  }
}

// ─── DELETE /api/policies ────────────────────────────────────────────────────

/**
 * Delete a policy by ID.
 *
 * Query parameters:
 * - id: The policy ID to delete
 *
 * Responses:
 * - 200: Policy deleted
 * - 400: Missing ID
 * - 404: Policy not found
 */
export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')

  if (!id) {
    return NextResponse.json(
      { success: false, error: 'Query parameter "id" is required' },
      { status: 400 },
    )
  }

  if (!policies.has(id)) {
    return NextResponse.json(
      { success: false, error: `Policy "${id}" not found` },
      { status: 404 },
    )
  }

  // Prevent deletion of the default policy
  if (id === 'pol_default') {
    return NextResponse.json(
      { success: false, error: 'Cannot delete the default policy' },
      { status: 403 },
    )
  }

  policies.delete(id)

  return NextResponse.json({
    success: true,
    message: `Policy "${id}" deleted`,
  })
}
