// ============================================================================
// WP-B: Auth.js (NextAuth v5) database schema — PostgreSQL
// Production-ready schema compatible with @auth/drizzle-adapter
// Tables: users, accounts, sessions, verificationTokens
// ============================================================================

import { integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'

// ─── Users ──────────────────────────────────────────────────
export const users = pgTable('auth_users', {
  id: text('id').primaryKey(),
  name: text('name'),
  email: text('email').notNull(),
  emailVerified: timestamp('email_verified', { mode: 'date' }),
  image: text('image'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
})

// ─── Accounts ───────────────────────────────────────────────
// Column names match @auth/drizzle-adapter expectations (snake_case properties)
export const accounts = pgTable(
  'auth_accounts',
  {
    id: text('id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })],
)

// ─── Sessions ───────────────────────────────────────────────
export const sessions = pgTable('auth_sessions', {
  id: text('id').primaryKey(),
  sessionToken: text('session_token').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date' }).notNull(),
})

// ─── Verification Tokens ────────────────────────────────────
export const verificationTokens = pgTable(
  'auth_verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { mode: 'date' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
)
