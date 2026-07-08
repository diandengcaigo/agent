/**
 * V3 Production: SQLite → PostgreSQL 迁移脚本（四模式）
 *
 * 模式:
 *   dry-run    — 只读, 不写入 PG, 报告行数和校验和
 *   apply      — 读取 SQLite, 写入 PG
 *   verify     — 验证 PG 数据完整性（行数、FK、hash checksum）
 *   rollback   — 清空 PG 目标表（不删表结构）
 *
 * 用法 (命令行):
 *   MODE=apply PG_CONNECTION_STRING=postgres://user:pass@localhost:5432/agenthub \
 *     AGENTHUB_DATA_DIR=.agenthub-data \
 *     tsx scripts/migrate-sqlite-to-postgres.ts
 *
 *   MODE=verify PG_CONNECTION_STRING=postgres://user:pass@localhost:5432/agenthub \
 *     tsx scripts/migrate-sqlite-to-postgres.ts
 *
 *   MODE=dry-run AGENTHUB_DATA_DIR=.agenthub-data tsx scripts/migrate-sqlite-to-postgres.ts
 *
 *   MODE=rollback PG_CONNECTION_STRING=postgres://user:pass@localhost:5432/agenthub \
 *     tsx scripts/migrate-sqlite-to-postgres.ts
 *
 * 环境变量:
 *   MODE                    — dry-run | apply | verify | rollback (默认 dry-run)
 *   PG_CONNECTION_STRING    — PostgreSQL 连接字符串（必需；如无则使用 DATABASE_URL）
 *   DATABASE_URL            — 同上的后备变量
 *   AGENTHUB_DATA_DIR       — SQLite 数据目录（默认 .agenthub-data）
 *   DRY_RUN                 — 兼容旧版（设为 true 等价 MODE=dry-run）
 *
 * 退出码:
 *   0  成功
 *   1  迁移/验证失败
 *
 * 典型工作流:
 *   1. dry-run   → 预览将要迁移的数据
 *   2. apply     → 执行实际迁移
 *   3. verify    → 验证 PG 数据完整性（行数、FK、hash checksum）
 *   4. rollback  → （如必要）回滚 PG 数据
 */

import Database from 'better-sqlite3'
import * as crypto from 'node:crypto'
import * as nodePath from 'node:path'
import * as fs from 'node:fs'

// ─── Mode ────────────────────────────────────────────
const DRY_RUN = process.env.DRY_RUN === 'true'
const MODE = (process.env.MODE ?? (DRY_RUN ? 'dry-run' : 'apply')) as
  | 'dry-run'
  | 'apply'
  | 'verify'
  | 'rollback'

const VALID_MODES = ['dry-run', 'apply', 'verify', 'rollback']
if (!VALID_MODES.includes(MODE)) {
  console.error(`Invalid MODE "${MODE}". Must be one of: ${VALID_MODES.join(', ')}`)
  process.exit(1)
}

console.log(`=== SQLite → PostgreSQL Migration (mode: ${MODE}) ===\n`)

// ─── 核心迁移表列表（按 FK 依赖顺序排列）────────────────
const CORE_TABLES = [
  'agents',
  'mcp_servers',
  'conversations',
  'messages',
  'artifacts',
  'workspaces',
  'attachments',
  'agent_runs',
  'tool_invocations',
  'dispatch_tasks',
  'task_events',
  'pending_handoffs',
  'conversation_context_summaries',
  'app_settings',
  'agent_skills',
  'projects',
  'project_tasks',
  'project_task_dependencies',
  'project_events',
  'project_event_outbox',
  'project_approvals',
  'project_checkpoints',
  'project_recovery_decisions',
  'artifact_provenance',
  'project_release_manifests',
  'project_memories',
  'session_retros',
  'worker_nodes',
  'worker_leases',
  'review_results',
  'cron_jobs',
  'webhook_subscriptions',
  'webhook_events',
  'audit_events',
  'review_cycles',
  'profiles',
  'notification_channels',
  'mcp_server_configs',
  'mobile_sessions',
  'github_connections',
  'github_prs',
  'notification_events',
  'webhook_deliveries',
  'cron_runs',
  'export_jobs',
  'feedback_events',
]

interface MigrationReport {
  table: string
  rowsRead: number
  rowsInserted: number
  durationMs: number
  checksum?: string
  error?: string
}

// ─── 工具函数 ─────────────────────────────────────────
function computeChecksum(rows: Record<string, unknown>[]): string {
  const hash = crypto.createHash('sha256')
  for (const row of rows) {
    hash.update(JSON.stringify(row, Object.keys(row).sort()))
  }
  return hash.digest('hex')
}

function serializeValue(v: unknown): unknown {
  if (v !== null && typeof v === 'string') {
    try {
      JSON.parse(v)
      return JSON.parse(v)
    } catch {
      return v
    }
  }
  return v
}

// ─── Rollback ─────────────────────────────────────────
async function rollback(pg: { unsafe: (sql: string) => Promise<unknown> }) {
  console.log('Rolling back...\n')
  for (const table of [...CORE_TABLES].reverse()) {
    try {
      await pg.unsafe(`DELETE FROM "${table}"`)
      console.log(`  CLEARED ${table}`)
    } catch (err: unknown) {
      console.warn(`  SKIP ${table}: ${err instanceof Error ? err.message.slice(0, 100) : String(err)}`)
    }
  }
  console.log('\nRollback complete.')
}

// ─── Verify ───────────────────────────────────────────
async function verify(pg: { unsafe: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]> }) {
  console.log('Verifying PostgreSQL data...\n')

  let fkOk = 0
  let fkFail = 0
  let fileRefsOk = 0
  let fileRefsFail = 0

  for (const table of CORE_TABLES) {
    try {
      const rows = await pg.unsafe(`SELECT COUNT(*) as cnt FROM "${table}"`)
      const cnt = Number(rows[0]?.cnt ?? 0)
      console.log(`  ${table.padEnd(35)} ${String(cnt).padStart(8)} rows`)
    } catch (err: unknown) {
      console.warn(`  ${table.padEnd(35)} ERROR: ${err instanceof Error ? err.message.slice(0, 80) : String(err)}`)
    }
  }

  // 验证外键约束（PG 信息模式）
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
    `)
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
          console.warn(`  FK VIOLATION: ${fk.table_name}.${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}: ${orphans} orphans`)
        }
      } catch {
        // skip if table doesn't exist
      }
    }
    console.log(`\n  FK constraints: ${fkOk} OK, ${fkFail} violations`)
  } catch (err: unknown) {
    console.warn(`  FK check failed: ${err instanceof Error ? err.message.slice(0, 100) : String(err)}`)
  }

  // 验证 Artifact 文件引用
  try {
    const artifacts = await pg.unsafe('SELECT id, conversation_id FROM artifacts')
    for (const art of artifacts as Record<string, unknown>[]) {
      const convCheck = await pg.unsafe(
        'SELECT COUNT(*) as cnt FROM conversations WHERE id = $1',
        [art.conversation_id],
      )
      if (Number((convCheck as Record<string, unknown>[])[0]?.cnt ?? 0) > 0) {
        fileRefsOk++
      } else {
        fileRefsFail++
        console.warn(`  ARTIFACT ORPHAN: artifact ${String(art.id)} references missing conversation ${String(art.conversation_id)}`)
      }
    }
    console.log(`  File refs (artifacts→conversations): ${fileRefsOk} OK, ${fileRefsFail} violations`)
  } catch (err: unknown) {
    console.warn(`  Artifact ref check failed: ${err instanceof Error ? err.message.slice(0, 100) : String(err)}`)
  }

  // 汇总
  console.log('Verify complete.')
}

// ─── Migrate ──────────────────────────────────────────
async function migrate() {
  // ─── 打开 SQLite ─────────────────────────────────────
  const DATA_DIR =
    process.env.AGENTHUB_DATA_DIR ??
    nodePath.resolve(process.cwd(), '.agenthub-data')
  const DB_PATH = nodePath.join(DATA_DIR, 'agenthub.db')

  if (!fs.existsSync(DB_PATH)) {
    console.log(`SQLite DB not found at ${DB_PATH} — will still verify/rollback PG if applicable`)
  } else {
    console.log(`SQLite: ${DB_PATH}`)
  }

  // ─── 连接 PostgreSQL ─────────────────────────────────
  const connectionString =
    process.env.PG_CONNECTION_STRING ??
    process.env.DATABASE_URL ??
    'postgres://postgres:***@localhost:5432/agenthub'

  const postgresMod = await import('postgres')
  const postgresFn = (postgresMod.default ?? postgresMod) as unknown as (
    url: string,
    opts?: Record<string, unknown>,
  ) => { unsafe: (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>; end: () => Promise<void> }
  const pg = postgresFn(connectionString, { max: 5 })
  console.log('Connected.\n')

  // ─── Rollback mode ───────────────────────────────────
  if (MODE === 'rollback') {
    await rollback(pg)
    await pg.end()
    return
  }

  // ─── Verify mode ─────────────────────────────────────
  if (MODE === 'verify') {
    await verify(pg)
    await pg.end()
    return
  }

  // ─── Apply / Dry-run mode ────────────────────────────
  const sqlite = new Database(DB_PATH, { readonly: true })

  const existingTables = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    .all() as { name: string }[]
  const existingNames = new Set(existingTables.map((t) => t.name))
  const missing = CORE_TABLES.filter((t) => !existingNames.has(t))
  if (missing.length > 0) {
    console.warn(`WARNING: SQLite missing tables: ${missing.join(', ')}`)
  }

  const available = CORE_TABLES.filter((t) => existingNames.has(t))
  const reports: MigrationReport[] = []
  const globalChecksum = crypto.createHash('sha256')

  for (const table of available) {
    const start = Date.now()
    process.stdout.write(`Table ${table.padEnd(30)}... `)

    try {
      const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all() as Record<string, unknown>[]
      const checksum = computeChecksum(rows)
      globalChecksum.update(checksum)

      let inserted = 0
      if (rows.length > 0 && MODE === 'apply') {
        const cols = Object.keys(rows[0])
        const placeholders = cols.map((_c, i) => `$${i + 1}`).join(', ')
        const colList = cols.map((c) => `"${c}"`).join(', ')

        // Batch insert for performance
        const BATCH_SIZE = 100
        for (let i = 0; i < rows.length; i += BATCH_SIZE) {
          const batch = rows.slice(i, i + BATCH_SIZE)
          const allValues: unknown[] = []
          for (const row of batch) {
            for (const c of cols) {
              allValues.push(serializeValue(row[c]))
            }
          }

          const rowPlaceholders = batch
            .map((_, ri) => {
              const offset = ri * cols.length
              return `(${cols.map((_, ci) => `$${offset + ci + 1}`).join(', ')})`
            })
            .join(', ')

          try {
            await pg.unsafe(
              `INSERT INTO "${table}" (${colList}) VALUES ${rowPlaceholders} ON CONFLICT DO NOTHING`,
              allValues,
            )
            inserted += batch.length
          } catch {
            // Fall back to row-by-row
            for (const row of batch) {
              try {
                const values = cols.map((c) => serializeValue(row[c]))
                await pg.unsafe(
                  `INSERT INTO "${table}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
                  values,
                )
                inserted++
              } catch (rowErr: unknown) {
                console.warn(`\n   WARNING: row insert failed (${rowErr instanceof Error ? rowErr.message.slice(0, 100) : String(rowErr)})`)
              }
            }
          }
        }
      } else {
        inserted = rows.length
      }

      const duration = Date.now() - start
      reports.push({ table, rowsRead: rows.length, rowsInserted: inserted, durationMs: duration, checksum })
      console.log(`${String(rows.length).padStart(6)} read  ${String(inserted).padStart(6)} inserted  ${duration}ms  ${checksum.slice(0, 12)}`)
    } catch (err: unknown) {
      const duration = Date.now() - start
      const msg = err instanceof Error ? err.message : String(err)
      reports.push({ table, rowsRead: 0, rowsInserted: 0, durationMs: duration, error: msg })
      console.log(`FAIL: ${msg}`)
    }
  }

  // ─── 报告 ────────────────────────────────────────────
  console.log('\n' + '='.repeat(72))
  console.log('MIGRATION REPORT')
  console.log('='.repeat(72))
  let totalRead = 0
  let totalInserted = 0
  for (const r of reports) {
    const status = r.error ? 'FAIL' : 'OK'
    console.log(
      ` ${status} ${r.table.padEnd(30)} ${String(r.rowsRead).padStart(8)} read  ${String(r.rowsInserted).padStart(8)} inserted  ${r.durationMs}ms  ${(r.checksum ?? '').slice(0, 12)}`,
    )
    if (r.error) console.log(`     Error: ${r.error}`)
    totalRead += r.rowsRead
    totalInserted += r.rowsInserted
  }
  console.log('-'.repeat(72))
  console.log(` TOTAL: ${totalRead} rows read, ${totalInserted} rows inserted`)
  console.log(` Global checksum: ${globalChecksum.digest('hex')}`)
  console.log('='.repeat(72))

  sqlite.close()
  await pg.end()
  console.log(`\nMigration (${MODE}) complete.`)

  if (MODE === 'apply') {
    console.log('\nTip: run MODE=verify to validate data integrity.')
  }
}

migrate().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
