/**
 * Migration: add project_memories table + project_id/auto_retro_enabled to conversations.
 *
 * 幂等可重复执行。
 * 执行: tsx src/db/migrate-add-project-memories.ts
 */
import { sql } from 'drizzle-orm'

import { db } from './client'

function safeAlter(stmt: string, columnName: string) {
  try {
    db.run(sql.raw(stmt))
    console.log(`✓ added column ${columnName}`)
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('duplicate column')) {
      console.log(`= column ${columnName} already exists, skip`)
    } else {
      throw err
    }
  }
}

function safeCreateTable(ddl: string, tableName: string) {
  try {
    db.run(sql.raw(ddl))
    console.log(`✓ created table ${tableName}`)
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('already exists')) {
      console.log(`= table ${tableName} already exists, skip`)
    } else {
      throw err
    }
  }
}

// 1. conversations 加 project_id
safeAlter(
  'ALTER TABLE conversations ADD COLUMN project_id TEXT',
  'conversations.project_id',
)

// 2. conversations 加 auto_retro_enabled
safeAlter(
  'ALTER TABLE conversations ADD COLUMN auto_retro_enabled INTEGER NOT NULL DEFAULT 1',
  'conversations.auto_retro_enabled',
)

// 3. 创建 project_memories 表
safeCreateTable(
  `CREATE TABLE project_memories (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('fact','decision','lesson','convention')),
    content TEXT NOT NULL,
    source TEXT NOT NULL CHECK(source IN ('agent','user','retro')),
    source_session_id TEXT,
    relevance_score INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  'project_memories',
)

safeCreateTable(
  'CREATE INDEX idx_project_memories_project ON project_memories(project_id, type)',
  'idx_project_memories_project',
)

console.log('✓ project-memories migration complete')
