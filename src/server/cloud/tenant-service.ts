// ============================================================================
// WP-B: Tenant service — cloud multi-tenant control plane
// Tenant lifecycle management using the existing org-schema (organizations table)
// ============================================================================

import { asc, eq } from 'drizzle-orm'

import { db } from '@/db/client'
import { organizations } from '@/db/org-schema'
import { newTenantId } from '@/server/ids'

// ─── Types ──────────────────────────────────────────────────

export interface Tenant {
  id: string
  name: string
  slug: string
  ownerId: string
  createdAt: Date
  updatedAt: Date
}

export interface CreateTenantInput {
  name: string
  ownerId: string
  slug?: string
}

// ─── Errors ─────────────────────────────────────────────────

export class TenantServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'TENANT_NOT_FOUND'
      | 'TENANT_ALREADY_EXISTS'
      | 'TENANT_INVALID_INPUT',
  ) {
    super(message)
    this.name = 'TenantServiceError'
  }
}

// ─── Helpers ────────────────────────────────────────────────

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// ─── TenantService ─────────────────────────────────────────

export class TenantService {
  /**
   * Create a new tenant (organization).
   * Uses the existing `organizations` table from org-schema.
   */
  async createTenant(input: CreateTenantInput): Promise<Tenant> {
    const { name, ownerId } = input
    const slug = input.slug ?? slugify(name)

    // Validate input
    if (!name || name.trim().length === 0) {
      throw new TenantServiceError(
        'Tenant name is required',
        'TENANT_INVALID_INPUT',
      )
    }
    if (!ownerId || ownerId.trim().length === 0) {
      throw new TenantServiceError(
        'Owner ID is required',
        'TENANT_INVALID_INPUT',
      )
    }

    // Check slug uniqueness
    const existing = db
      .select()
      .from(organizations)
      .where(eq(organizations.slug, slug))
      .get()

    if (existing) {
      throw new TenantServiceError(
        `Tenant with slug "${slug}" already exists`,
        'TENANT_ALREADY_EXISTS',
      )
    }

    const id = newTenantId()
    const now = new Date()

    db.insert(organizations).values({
      id,
      name: name.trim(),
      slug,
      ownerId,
      createdAt: now,
      updatedAt: now,
    }).run()

    return this.getTenant(id)
  }

  /**
   * Get a tenant by ID.
   */
  getTenant(id: string): Tenant {
    const row = db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .get()

    if (!row) {
      throw new TenantServiceError(
        `Tenant ${id} not found`,
        'TENANT_NOT_FOUND',
      )
    }

    return row as Tenant
  }

  /**
   * List all tenants, ordered by name.
   */
  listTenants(): Tenant[] {
    const rows = db
      .select()
      .from(organizations)
      .orderBy(asc(organizations.name))
      .all()

    return rows as Tenant[]
  }

  /**
   * Delete a tenant by ID.
   */
  deleteTenant(id: string): void {
    const existing = db
      .select()
      .from(organizations)
      .where(eq(organizations.id, id))
      .get()

    if (!existing) {
      throw new TenantServiceError(
        `Tenant ${id} not found`,
        'TENANT_NOT_FOUND',
      )
    }

    db.delete(organizations).where(eq(organizations.id, id)).run()
  }
}
