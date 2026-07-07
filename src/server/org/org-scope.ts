// ============================================================================
// WP-B: Organization scope middleware — production
// Provides org access control, query filtering, and project access assertion.
// Works with permission-service for org-level RBAC.
// ============================================================================

import { and, eq } from 'drizzle-orm'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import { organizationMembers } from '@/db/org-schema'
import { projects } from '@/db/schema.pg'
import {
  hasPermission,
  type OrgRole,
  type Resource,
  type Action,
} from '@/server/authz/permission-service'

// ─── Types ─────────────────────────────────────────────────────
export class OrgAccessError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 403,
  ) {
    super(message)
    this.name = 'OrgAccessError'
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyDb = PgDatabase<any, any, any>
/* eslint-enable @typescript-eslint/no-explicit-any */

// ─── Middleware-style helpers ───────────────────────────────────

/**
 * Assert that `userId` is a member of `orgId` with at least the given
 * level of access. Throws OrgAccessError if not authorized.
 */
export async function requireOrgAccess(
  db: AnyDb,
  userId: string,
  orgId: string,
  requiredResource?: Resource,
  requiredAction?: Action,
): Promise<OrgRole> {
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

  if (member.length === 0) {
    throw new OrgAccessError(
      `User ${userId} is not a member of organization ${orgId}`,
      401,
    )
  }

  const role = member[0].role as OrgRole

  if (requiredResource && requiredAction) {
    if (!hasPermission(role, requiredResource, requiredAction)) {
      throw new OrgAccessError(
        `User ${userId} with role ${role} does not have ${requiredAction} access to ${requiredResource}`,
      )
    }
  }

  return role
}

/**
 * Append an org_id filter to an existing query builder.
 * Useful for Drizzle queries on tables that have an `orgId` column.
 * Uses `as any` cast since org_id is added to the projects table via RLS migration.
 *
 * @example
 * ```ts
 * const q = db.select().from(projects).where(eq(projects.status, 'ACTIVE'))
 * const filtered = filterByOrg(q as any, orgId)
 * ```
 */
export function filterByOrg(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: { where: (condition: any) => any },
  orgId: string,
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return query.where(eq((projects as any).orgId, orgId))
}

/**
 * Assert that a user has access to a specific project.
 * Checks membership of the project's org, then project-level permissions.
 */
export async function assertProjectAccess(
  db: AnyDb,
  userId: string,
  projectId: string,
  requiredAction: Action = 'read',
): Promise<void> {
  // Fetch the project with org
  const project = await db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1)

  if (project.length === 0) {
    throw new OrgAccessError(`Project ${projectId} not found`, 404)
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orgId = (project[0] as any).orgId as string | null | undefined

  if (!orgId) {
    // Projects without an org are accessible to everyone (legacy)
    return
  }

  // Check organization membership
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

  if (member.length === 0) {
    throw new OrgAccessError(
      `User ${userId} is not a member of the organization that owns project ${projectId}`,
    )
  }

  const role = member[0].role as OrgRole

  // Check project-level permission
  if (!hasPermission(role, 'project', requiredAction)) {
    throw new OrgAccessError(
      `User ${userId} with role ${role} does not have ${requiredAction} access to project ${projectId}`,
    )
  }
}
