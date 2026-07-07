// ============================================================================
// WP-B: Organization schema — PostgreSQL
// Production-ready: organizations + organization_members with ownerId
// ============================================================================

import { pgTable, text, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core'

// ─── Organizations ─────────────────────────────────────────────
export const organizations = pgTable(
  'organizations',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    // Owner of the organization — references auth_users.id
    ownerId: text('owner_id').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('idx_orgs_slug').on(t.slug),
    index('idx_orgs_owner').on(t.ownerId),
  ],
)

// ─── Organization Members ──────────────────────────────────────
export const organizationMembers = pgTable(
  'organization_members',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    role: text('role', {
      enum: ['owner', 'admin', 'member', 'viewer'],
    }).notNull().default('member'),
    joinedAt: timestamp('joined_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('idx_org_members_org_user').on(t.orgId, t.userId),
    index('idx_org_members_user').on(t.userId),
  ],
)
