/**
 * Schema migration: add cron_jobs, webhook_subscriptions, webhook_events tables.
 *
 * 可重入 (idempotent)：表/列已存在时安全跳过。
 *
 * 执行：tsx src/db/migrate-add-cron-webhooks.ts
 */
import { sql } from 'drizzle-orm'

import { db } from './client'

function safeCreateTable(stmt: string, tableName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ created table ${tableName}`)
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.toLowerCase().includes('already exists')
    ) {
      console.log(`= table ${tableName} already exists, skip`)
    } else {
      throw err
    }
  }
}

function safeAlter(stmt: string, columnName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ added column ${columnName}`)
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.toLowerCase().includes('duplicate column')
    ) {
      console.log(`= column ${columnName} already exists, skip`)
    } else {
      throw err
    }
  }
}

// ─── cron_jobs ────────────────────────────────────────────────
safeCreateTable(
  `CREATE TABLE IF NOT EXISTS cron_jobs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    schedule TEXT NOT NULL,
    prompt TEXT NOT NULL,
    skill_ids TEXT NOT NULL DEFAULT '[]',
    agent_id TEXT NOT NULL REFERENCES agents(id),
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    enabled INTEGER NOT NULL DEFAULT 1,
    last_run_at INTEGER,
    last_run_status TEXT,
    next_run_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  'cron_jobs',
)

// ─── webhook_subscriptions ────────────────────────────────────
safeCreateTable(
  `CREATE TABLE IF NOT EXISTS webhook_subscriptions (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    path TEXT NOT NULL UNIQUE,
    secret TEXT NOT NULL,
    prompt TEXT NOT NULL,
    skill_ids TEXT NOT NULL DEFAULT '[]',
    agent_id TEXT NOT NULL REFERENCES agents(id),
    conversation_id TEXT NOT NULL REFERENCES conversations(id),
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  'webhook_subscriptions',
)

// ─── webhook_events ───────────────────────────────────────────
safeCreateTable(
  `CREATE TABLE IF NOT EXISTS webhook_events (
    id TEXT PRIMARY KEY,
    subscription_id TEXT NOT NULL REFERENCES webhook_subscriptions(id),
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    run_id TEXT,
    created_at INTEGER NOT NULL
  )`,
  'webhook_events',
)

console.log('done')
