/**
 * Assumption Manager Service
 *
 * Manages explicit assumption confirmation for high-impact decisions.
 * Assumptions can be created, listed, filtered by impact, and resolved.
 *
 * P0 — used during RequirementGap resolution and before task execution.
 */

// ─── Data structures ─────────────────────────────────────

export type AssumptionImpact = 'low' | 'medium' | 'high'
export type AssumptionStatus = 'pending' | 'accepted' | 'rejected' | 'needs_revision'

export interface Assumption {
  id: string
  projectId: string
  description: string
  impact: AssumptionImpact
  status: AssumptionStatus
  createdBy: string
  createdAt: number
  resolvedAt?: number
  resolution?: string
}

export interface CreateAssumptionInput {
  projectId: string
  description: string
  impact: AssumptionImpact
  createdBy: string
}

export interface ResolveAssumptionInput {
  status: Extract<AssumptionStatus, 'accepted' | 'rejected' | 'needs_revision'>
  resolution: string
}

// ─── In-memory store (lightweight; no DB dependency) ─────
// Replace with a DB-backed repository when persistence is needed.

const assumptions = new Map<string, Assumption>()

// ─── ID generator ────────────────────────────────────────

let _counter = 0
function nextId(): string {
  _counter++
  const ts = Date.now().toString(36)
  const seq = _counter.toString(36).padStart(4, '0')
  return `asmp_${ts}_${seq}`
}

// ─── Public API ──────────────────────────────────────────

/**
 * Create a new assumption for a project.
 */
export function createAssumption(input: CreateAssumptionInput): Assumption {
  const id = nextId()
  const now = Date.now()

  const assumption: Assumption = {
    id,
    projectId: input.projectId,
    description: input.description.trim(),
    impact: input.impact,
    status: 'pending',
    createdBy: input.createdBy.trim(),
    createdAt: now,
  }

  assumptions.set(id, assumption)
  return { ...assumption }
}

/**
 * List all assumptions for a project, optionally filtered by status.
 */
export function listAssumptions(
  projectId: string,
  status?: AssumptionStatus,
): Assumption[] {
  const results: Assumption[] = []
  assumptions.forEach((a) => {
    if (a.projectId !== projectId) return
    if (status !== undefined && a.status !== status) return
    results.push({ ...a })
  })
  // Newest first
  results.sort((a, b) => b.createdAt - a.createdAt)
  return results
}

/**
 * Resolve (accept / reject / request revision of) an assumption.
 */
export function resolveAssumption(
  id: string,
  input: ResolveAssumptionInput,
): Assumption {
  const a = assumptions.get(id)
  if (!a) {
    throw new Error(`Assumption not found: ${id}`)
  }
  if (a.status !== 'pending') {
    throw new Error(
      `Assumption ${id} is already ${a.status}; only pending assumptions can be resolved.`,
    )
  }

  a.status = input.status
  a.resolution = input.resolution.trim()
  a.resolvedAt = Date.now()

  return { ...a }
}

/**
 * Return only high-impact pending assumptions for a project.
 * Useful for surfacing blocking decisions before execution.
 */
export function getAssumptionsByImpact(
  projectId: string,
  minImpact: AssumptionImpact = 'high',
): Assumption[] {
  const impactOrder: Record<AssumptionImpact, number> = {
    low: 1,
    medium: 2,
    high: 3,
  }
  const minLevel = impactOrder[minImpact]

  const results: Assumption[] = []
  assumptions.forEach((a) => {
    if (a.projectId !== projectId) return
    if (a.status !== 'pending') return
    if (impactOrder[a.impact] < minLevel) return
    results.push({ ...a })
  })

  results.sort((a, b) => impactOrder[b.impact] - impactOrder[a.impact])
  return results
}

/**
 * Clear all assumptions (for test isolation).
 */
export function _resetAssumptions(): void {
  assumptions.clear()
}
