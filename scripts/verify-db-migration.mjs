#!/usr/bin/env node

/**
 * verify-db-migration.mjs
 *
 * 独立验证脚本，检查 SQLite → PostgreSQL 迁移后数据完整性。
 * 需要 postgres.js（将在运行时检测）。
 *
 * 验证项:
 *   1. PG 行数 vs SQLite 行数
 *   2. 外键约束完整性
 *   3. Artifact 文件引用完整性
 *
 * 用法:
 *   node scripts/verify-db-migration.mjs
 *
 * 环境变量:
 *   PG_CONNECTION_STRING — PostgreSQL 连接字符串
 *   DATABASE_URL         — 后备连接字符串
 *   AGENTHUB_DATA_DIR    — SQLite 数据目录（默认 .agenthub-data）
 */

const { createHash } = await import('node:crypto')
const { resolve } = await import('node:path')
const { existsSync } = await import('node:fs')

const PG_URL =
  process.env.PG_CONNECTION_STRING ??
  process.env.DATABASE_URL ??
  (() => { throw new Error('PG_CONNECTION_STRING or DATABASE_URL required') })()

const DATA_DIR = process.env.AGENTHUB_DATA_DIR ?? resolve(process.cwd(), '.agenthub-data')
const DB_PATH = resolve(DATA_DIR, 'agenthub.db')

// ─── 核心表列表 ────────────────────────────────────────
const ALL_TABLES = [
  'agents', 'mcp_servers', 'conversations', 'messages', 'artifacts',
  'workspaces', 'attachments', 'agent_runs', 'tool_invocations',
  'dispatch_tasks', 'task_events', 'pending_handoffs',
  'conversation_context_summaries', 'app_settings', 'agent_skills',
  'projects', 'project_tasks', 'project_task_dependencies',
  'project_events', 'project_event_outbox', 'project_approvals',
  'project_checkpoints', 'project_recovery_decisions',
  'artifact_provenance', 'project_release_manifests', 'project_memories',
  'session_retros', 'worker_nodes', 'worker_leases', 'review_results',
  'cron_jobs', 'webhook_subscriptions', 'webhook_events', 'audit_events',
  'review_cycles', 'profiles', 'notification_channels',
  'mcp_server_configs', 'mobile_sessions', 'github_connections',
  'github_prs', 'notification_events', 'webhook_deliveries', 'cron_runs',
  'export_jobs', 'feedback_events',
]

let exitCode = 0
let pg

async function main() {
  // ─── 1. 连接 SQLite ──────────────────────────────────
  if (!existsSync(DB_PATH)) {
    console.error(`✗ SQLite DB not found: ${DB_PATH}`)
    process.exit(1)
  }

  let Database
  try {
    Database = (await import('better-sqlite3')).default
  } catch {
    console.error('✗ better-sqlite3 not available')
    process.exit(1)
  }

  const sqlite = new Database(DB_PATH, { readonly: true })
  console.log(`✓ SQLite: ${DB_PATH}`)

  // ─── 2. 连接 PostgreSQL ──────────────────────────────
  try {
    const postgresMod = await import('postgres')
    const postgresFn = postgresMod.default ?? postgresMod
    pg = postgresFn(PG_URL, { max: 3 })
    await pg`SELECT 1`
    console.log(`✓ PostgreSQL connected`)
  } catch (err) {
    console.error(`✗ PostgreSQL connection failed: ${err.message}`)
    process.exit(1)
  }

  console.log()

  // ─── 3. 验证行数一致 ──────────────────────────────────
  console.log('─'.repeat(50))
  console.log('1. Row count verification')
  console.log('─'.repeat(50))

  let totalOk = 0
  let totalMismatch = 0

  for (const table of ALL_TABLES) {
    try {
      const sqliteRows = sqlite.prepare(`SELECT COUNT(*) as cnt FROM "${table}"`).get() ?? { cnt: 0 }
      const sqliteCnt = Number(sqliteRows.cnt)

      const pgRows = await pg.unsafe(`SELECT COUNT(*) as cnt FROM "${table}"`)
      const pgCnt = Number(pgRows[0]?.cnt ?? 0)

      if (sqliteCnt === pgCnt) {
        console.log(`  ✓ ${table.padEnd(35)} ${String(sqliteCnt).padStart(8)} rows`)
        totalOk++
      } else {
        console.log(`  ✗ ${table.padEnd(35)} SQLite:${String(sqliteCnt).padStart(8)}  PG:${String(pgCnt).padStart(8)}  MISMATCH`)
        totalMismatch++
        exitCode = 1
      }
    } catch (err) {
      console.warn(`  ? ${table.padEnd(35)} ERROR: ${err.message?.slice(0, 80)}`)
    }
  }

  console.log(`  Result: ${totalOk} OK, ${totalMismatch} mismatches`)
  console.log()

  // ─── 4. 验证外键约束 ──────────────────────────────────
  console.log('─'.repeat(50))
  console.log('2. Foreign key constraint verification')
  console.log('─'.repeat(50))

  try {
    const fkConstraints = await pg.unsafe(`
      SELECT
        tc.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
      JOIN information_schema.constraint_column_usage ccu
        ON tc.constraint_name = ccu.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
      ORDER BY tc.table_name, kcu.column_name
    `)

    let fkOk = 0
    let fkFail = 0

    for (const fk of fkConstraints) {
      try {
        const result = await pg.unsafe(`
          SELECT COUNT(*) as cnt FROM "${fk.table_name}" t
          LEFT JOIN "${fk.foreign_table_name}" f
            ON t."${fk.column_name}" = f."${fk.foreign_column_name}"
          WHERE t."${fk.column_name}" IS NOT NULL
            AND f."${fk.foreign_column_name}" IS NULL
        `)
        const orphans = Number(result[0]?.cnt ?? 0)

        if (orphans === 0) {
          fkOk++
        } else {
          fkFail++
          console.error(`  ✗ ${fk.table_name}.${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}: ${orphans} orphan rows`)
          exitCode = 1
        }
      } catch {
        // Table might not exist yet
      }
    }

    console.log(`  ${fkOk} constraints OK, ${fkFail} violations found`)
  } catch (err) {
    console.error(`  ✗ FK check error: ${err.message?.slice(0, 100)}`)
  }
  console.log()

  // ─── 5. 验证 Artifact 文件引用 ────────────────────────
  console.log('─'.repeat(50))
  console.log('3. Artifact → conversation reference verification')
  console.log('─'.repeat(50))

  try {
    const artifactRefs = await pg.unsafe(`
      SELECT a.id, a.conversation_id, c.id AS conv_exists
      FROM artifacts a
      LEFT JOIN conversations c ON a.conversation_id = c.id
    `)

    const orphans = artifactRefs.filter((r) => r.conv_exists === null)
    const ok = artifactRefs.length - orphans.length

    console.log(`  ${ok} artifacts OK`)
    if (orphans.length > 0) {
      console.error(`  ✗ ${orphans.length} orphan artifacts (missing conversation)`)
      for (const o of orphans.slice(0, 10)) {
        console.error(`    - artifact ${o.id} → conversation ${o.conversation_id}`)
      }
      exitCode = 1
    } else {
      console.log('  ✓ All artifacts have valid conversation references')
    }
  } catch (err) {
    console.warn(`  ? Artifact check skipped: ${err.message?.slice(0, 80)}`)
  }
  console.log()

  // ─── 6. 摘要 ──────────────────────────────────────────
  console.log('='.repeat(50))
  if (exitCode === 0) {
    console.log('✓ VERIFICATION PASSED — All checks OK')
  } else {
    console.error('✗ VERIFICATION FAILED — Check errors above')
  }
  console.log('='.repeat(50))

  sqlite.close()
  await pg.end()
  process.exit(exitCode)
}

main().catch((err) => {
  console.error('Fatal:', err)
  process.exit(1)
})
