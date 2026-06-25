/**
 * Schema migration: add review_cycles table.
 *
 * 可重入 (idempotent)：表已存在时安全跳过。
 *
 * 执行：tsx src/db/migrate-add-review-cycles.ts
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

// ─── review_cycles ────────────────────────────────────────────
safeCreateTable(
  `CREATE TABLE IF NOT EXISTS review_cycles (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    reviewer_agent_id TEXT REFERENCES agents(id),
    reviewee_agent_id TEXT NOT NULL REFERENCES agents(id),
    trigger TEXT NOT NULL CHECK(trigger IN ('auto', 'manual')),
    status TEXT NOT NULL CHECK(status IN ('pending', 'in_progress', 'completed', 'rejected')),
    review_prompt TEXT,
    feedback TEXT,
    strengths TEXT,
    improvements TEXT,
    created_at INTEGER NOT NULL,
    completed_at INTEGER
  )`,
  'review_cycles',
)

console.log('done')
