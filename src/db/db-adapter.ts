/**
 * V3 POC: Dual DB adapter — SQLite (existing) or PostgreSQL (v3).
 *
 * Returns the appropriate Drizzle client depending on DB_TYPE env variable.
 */
import Database from 'better-sqlite3'
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3'
import { mkdirSync } from 'node:fs'
import * as nodePath from 'node:path'

import { bootstrapDatabase } from './bootstrap'
import * as sqliteSchema from './schema'

/** PostgreSQL 类型签名（仅在 DB_TYPE=postgres 时 import） */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
type PgClient = import('postgres').Sql<{}>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PgDb = import('drizzle-orm/pg-core').PgDatabase<any, any, any>

type SqliteAdapter = {
  db: ReturnType<typeof drizzleSqlite>
  client: Database.Database
  schema: typeof sqliteSchema
}

type PostgresAdapter = {
  db: PgDb
  client: PgClient
  schema: typeof import('./schema.pg')
}

let _pgClient: PgClient | null = null
let _pgDb: PgDb | null = null
let _sqliteDb: SqliteAdapter | null = null

// ─── SQLite ───────────────────────────────────────────────────

function createSqliteDb() {
  const DATA_DIR =
    process.env.AGENTHUB_DATA_DIR ??
    nodePath.resolve(/* turbopackIgnore: true */ process.cwd(), '.agenthub-data')
  const DB_PATH = nodePath.join(DATA_DIR, 'agenthub.db')

  mkdirSync(DATA_DIR, { recursive: true })
  mkdirSync(nodePath.join(DATA_DIR, 'workspaces'), { recursive: true })

  const globalForDb = globalThis as unknown as { sqlite?: Database.Database }

  const sqlite =
    globalForDb.sqlite ??
    new Database(DB_PATH, { fileMustExist: false })

  if (!globalForDb.sqlite) {
    sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    globalForDb.sqlite = sqlite
  }

  bootstrapDatabase(sqlite)

  const db = drizzleSqlite(sqlite, { schema: sqliteSchema })
  return { db, client: sqlite, schema: sqliteSchema }
}

// ─── PostgreSQL ───────────────────────────────────────────────

async function createPgDb() {
  const postgres = await import('postgres')
  const pgJs = await import('drizzle-orm/postgres-js')

  const connectionString =
    process.env.PG_CONNECTION_STRING ??
    process.env.DATABASE_URL ??
    'postgres://postgres:***@localhost:5432/agenthub'

  // postgres.js uses `export =` CJS-style; dynamic import needs .default or type cast
  const pgConnect = (postgres.default ?? postgres) as unknown as (
    url: string,
    opts?: Record<string, unknown>,
  ) => PgClient
  const sql = pgConnect(connectionString, {
    max: 10,
    idle_timeout: 30,
    connect_timeout: 10,
  })

  // Dynamic import of pg schema — only resolved when DB_TYPE=postgres
  const pgSchema = await import('./schema.pg')

  const db = pgJs.drizzle(sql, { schema: pgSchema }) as unknown as PgDb
  return { db, client: sql, schema: pgSchema }
}

// ─── Public API ───────────────────────────────────────────────

export type DbBackend = 'sqlite' | 'postgres'

export function getDbBackend(): DbBackend {
  const t = process.env.DB_TYPE?.trim().toLowerCase()
  if (t === 'postgres' || t === 'pg') return 'postgres'
  return 'sqlite'
}

/**
 * Get the current Drizzle database instance.
 *
 * In SQLite mode, this is synchronous and cached globally.
 * In PostgreSQL mode, it's async — first call creates the connection.
 */
export async function getDb(): Promise<{
  db: SqliteAdapter['db'] | PgDb
  client: SqliteAdapter['client'] | PgClient
  schema: typeof sqliteSchema | typeof import('./schema.pg')
  backend: DbBackend
}> {
  const backend = getDbBackend()

  if (backend === 'postgres') {
    if (!_pgDb) {
      const created = await createPgDb()
      _pgClient = created.client
      _pgDb = created.db
    }
    const pgSchema = await import('./schema.pg')
    return { db: _pgDb!, client: _pgClient!, schema: pgSchema, backend }
  }

  // SQLite (default)
  if (!_sqliteDb) {
    _sqliteDb = createSqliteDb()
  }
  return {
    db: _sqliteDb.db,
    client: _sqliteDb.client,
    schema: _sqliteDb.schema,
    backend: 'sqlite',
  }
}
