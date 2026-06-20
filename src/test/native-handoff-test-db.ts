import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'

import { bootstrapDatabase } from '@/db/bootstrap'
import * as schema from '@/db/schema'

export interface NativeHandoffTestDb {
  db: BetterSQLite3Database<typeof schema>
  sqlite: Database.Database
}

export interface NativeHandoffTestDbOptions {
  failOnEventType?: string
}

export function createInMemoryAgentHubDb(
  options: NativeHandoffTestDbOptions = {},
): NativeHandoffTestDb {
  const sqlite = new Database(':memory:')
  sqlite.pragma('foreign_keys = ON')
  bootstrapDatabase(sqlite)

  if (options.failOnEventType) {
    sqlite.exec(`
      CREATE TRIGGER fail_task_event_insert
      BEFORE INSERT ON task_events
      WHEN NEW.type = '${escapeSqlLiteral(options.failOnEventType)}'
      BEGIN
        SELECT RAISE(ABORT, 'injected task event insert failure');
      END
    `)
  }

  return { db: drizzle(sqlite, { schema }), sqlite }
}

function escapeSqlLiteral(value: string): string {
  return value.replaceAll("'", "''")
}
