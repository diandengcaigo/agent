/**
 * Migration: add agent_skills table + skill_ids column to agents.
 *
 * 幂等可重复执行。
 * 执行: tsx src/db/migrate-add-agent-skills.ts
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

// 1. agents 表加 skill_ids 列
safeAlter(
  "ALTER TABLE agents ADD COLUMN skill_ids TEXT NOT NULL DEFAULT '[]'",
  'agents.skill_ids',
)

// 2. 创建 agent_skills 表
safeCreateTable(
  `CREATE TABLE agent_skills (
    id TEXT PRIMARY KEY,
    agent_id TEXT REFERENCES agents(id),
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    content TEXT NOT NULL,
    trigger_keywords TEXT NOT NULL DEFAULT '[]',
    tags TEXT NOT NULL DEFAULT '[]',
    use_count INTEGER NOT NULL DEFAULT 0,
    success_rate REAL NOT NULL DEFAULT 0,
    last_used_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  'agent_skills',
)

safeCreateTable(
  'CREATE INDEX idx_agent_skills_agent ON agent_skills(agent_id)',
  'idx_agent_skills_agent',
)
safeCreateTable(
  'CREATE INDEX idx_agent_skills_name ON agent_skills(name)',
  'idx_agent_skills_name',
)

console.log('✓ agent-skills migration complete')
