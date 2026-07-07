// ============================================================================
// WP-B: Organization permission service — production RBAC
// Role hierarchy: owner(100) > admin(80) > member(50) > viewer(10)
// Resources: project, run, artifact, approval, mcp, webhook, cron, export
// Actions: create, read, update, delete, approve
// ============================================================================

import { and, eq } from 'drizzle-orm'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import { organizationMembers } from '@/db/org-schema'

// ─── Types ─────────────────────────────────────────────────────
export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer'

export type Resource =
  | 'project'
  | 'run'
  | 'artifact'
  | 'approval'
  | 'mcp'
  | 'webhook'
  | 'cron'
  | 'export'

export type Action = 'create' | 'read' | 'update' | 'delete' | 'approve'

// ─── Role hierarchy ────────────────────────────────────────────
const ROLE_HIERARCHY: Record<OrgRole, number> = {
  owner: 100,
  admin: 80,
  member: 50,
  viewer: 10,
}

/**
 * Expanded CRUD permission matrix per role.
 * owner > admin > member > viewer
 * Resources: project, run, artifact, approval, mcp, webhook, cron, export
 * Actions: create, read, update, delete, approve
 */
const CRUD_PERMISSIONS: Record<OrgRole, Partial<Record<Resource, Action[]>>> = {
  // ── Owner: full access to everything ──────────────────────
  owner: {
    project:  ['create', 'read', 'update', 'delete', 'approve'],
    run:      ['create', 'read', 'update', 'delete', 'approve'],
    artifact: ['create', 'read', 'update', 'delete', 'approve'],
    approval: ['create', 'read', 'update', 'delete', 'approve'],
    mcp:      ['create', 'read', 'update', 'delete'],
    webhook:  ['create', 'read', 'update', 'delete'],
    cron:     ['create', 'read', 'update', 'delete'],
    export:   ['create', 'read', 'update', 'delete'],
  },
  // ── Admin: full CRUD on most, can approve ──────────────
  admin: {
    project:  ['create', 'read', 'update', 'delete', 'approve'],
    run:      ['create', 'read', 'update', 'delete', 'approve'],
    artifact: ['create', 'read', 'update', 'delete'],
    approval: ['create', 'read', 'update', 'approve'],
    mcp:      ['create', 'read', 'update', 'delete'],
    webhook:  ['create', 'read', 'update', 'delete'],
    cron:     ['create', 'read', 'update', 'delete'],
    export:   ['create', 'read', 'update', 'delete'],
  },
  // ── Member: basic CRUD, no delete on sensitive resources ──
  member: {
    project:  ['create', 'read', 'update'],
    run:      ['create', 'read', 'update'],
    artifact: ['create', 'read', 'update'],
    approval: ['create', 'read'],
    mcp:      ['read'],
    webhook:  ['read'],
    cron:     ['create', 'read', 'update'],
    export:   ['create', 'read'],
  },
  // ── Viewer: read-only ─────────────────────────────────
  viewer: {
    project:  ['read'],
    run:      ['read'],
    artifact: ['read'],
    approval: ['read'],
    mcp:      ['read'],
    webhook:  ['read'],
    cron:     ['read'],
    export:   ['read'],
  },
}

// ─── Pure logic helpers (no DB needed) ─────────────────────────

/**
 * Check whether `userRole` has at least the role level of `requiredRole`.
 * owner(100) > admin(80) > member(50) > viewer(10)
 */
export function hasRoleLevel(userRole: OrgRole, requiredRole: OrgRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole]
}

/**
 * Check if a role has a specific action on a resource.
 */
export function hasPermission(
  role: OrgRole,
  resource: Resource,
  action: Action,
): boolean {
  const actions = CRUD_PERMISSIONS[role][resource]
  return actions !== undefined && actions.includes(action)
}

/**
 * Check whether a given role has any access to a resource at all.
 */
export function hasResourceAccess(role: OrgRole, resource: Resource): boolean {
  const actions = CRUD_PERMISSIONS[role][resource]
  return actions !== undefined && actions.length > 0
}

// ─── DB-backed checks (requires drizzle PgDatabase instance) ───

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyDb = PgDatabase<any, any, any>
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Fetch all organization members for a given org.
 */
export async function getOrgMembers(
  db: AnyDb,
  orgId: string,
) {
  return db
    .select()
    .from(organizationMembers)
    .where(eq(organizationMembers.orgId, orgId))
}

/**
 * Check whether a user has the given action permission on a resource
 * within an organization.
 */
export async function checkPermission(
  db: AnyDb,
  userId: string,
  orgId: string,
  resource: Resource,
  action: Action,
): Promise<boolean> {
  const member = await db
    .select()
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.orgId, orgId),
        eq(organizationMembers.userId, userId),
      ),
    )
    .limit(1)

  if (member.length === 0) return false

  const role = member[0].role as OrgRole
  return hasPermission(role, resource, action)
}

/**
 * Get the role of a user within an organization, or null if not a member.
 */
export async function getUserOrgRole(
  db: AnyDb,
  userId: string,
  orgId: string,
): Promise<OrgRole | null> {
  const member = await db
    .select()
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.orgId, orgId),
        eq(organizationMembers.userId, userId),
      ),
    )
    .limit(1)

  return member.length > 0 ? (member[0].role as OrgRole) : null
}
