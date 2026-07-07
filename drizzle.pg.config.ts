import type { Config } from 'drizzle-kit'

export default {
  schema: './src/db/schema.pg.ts',
  out: './drizzle-pg',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.PG_CONNECTION_STRING ?? process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/agenthub',
  },
  verbose: true,
  strict: true,
} satisfies Config
