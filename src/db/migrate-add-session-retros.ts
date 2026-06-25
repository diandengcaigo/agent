/**
 * Migration: add session_retros table + retro columns to conversations.
 *
 * 幂等可重复执行。
 * 执行: tsx src/db/migrate-add-session-retros.ts
 */
import { sql } from 'drizzle-orm'

import { db } from './client'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function safeAlter(stmt: string, columnName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ added column ${columnName}`)
  } catch (err) {
    const message = errorMessage(err)
    if (message.includes('duplicate column') || message.includes('already exists')) {
      console.log(`- column ${columnName} already exists`)
    } else {
      console.warn(`✗ alter ${columnName} failed:`, message)
    }
  }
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

// 1. session_retros table
safeCreateTable(
  `CREATE TABLE IF NOT EXISTS session_retros (
    id TEXT PRIMARY KEY NOT NULL,
    conversation_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    key_decisions TEXT NOT NULL DEFAULT '[]',
    artifact_ids TEXT NOT NULL DEFAULT '[]',
    pitfalls TEXT NOT NULL DEFAULT '[]',
    lessons_learned TEXT NOT NULL DEFAULT '[]',
    agent_performance TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    model_used TEXT,
    token_usage INTEGER
  )`,
  'session_retros',
)

// 2. Add columns to conversations
safeAlter('ALTER TABLE conversations ADD COLUMN project_id TEXT', 'conversations.project_id')
safeAlter('ALTER TABLE conversations ADD COLUMN auto_retro_enabled INTEGER NOT NULL DEFAULT 0', 'conversations.auto_retro_enabled')

console.log('Done: migrate-add-session-retros')
