/**
 * Migration: add profiles + notification_channels tables (Phase 4-5).
 *
 * 幂等可重复执行。
 * 执行: tsx src/db/migrate-add-profiles-notifications.ts
 */
import { sql } from 'drizzle-orm'

import { db } from './client'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function safeCreateTable(stmt: string, tableName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ created table ${tableName}`)
  } catch (err) {
    const message = errorMessage(err)
    if (message.includes('already exists')) {
      console.log(`- table ${tableName} already exists`)
    } else {
      console.warn(`✗ create table ${tableName} failed:`, message)
    }
  }
}

safeCreateTable(
  `CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    config TEXT NOT NULL DEFAULT '{}',
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  'profiles',
)

safeCreateTable(
  `CREATE TABLE IF NOT EXISTS notification_channels (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    config TEXT NOT NULL DEFAULT '{}',
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL
  )`,
  'notification_channels',
)

console.log('Done: migrate-add-profiles-notifications')
