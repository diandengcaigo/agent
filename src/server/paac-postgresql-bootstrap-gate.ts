import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export type PaacPostgresqlBootstrapCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type PaacPostgresqlBootstrapGateSummary = {
  sqliteFirst: boolean
  pgDriverPresent: boolean
  postgresDialectPresent: boolean
  bootstrapPathDefined: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: PaacPostgresqlBootstrapCheck[]
  evidence: string[]
}

export function getPaacPostgresqlBootstrapGateSummary(): PaacPostgresqlBootstrapGateSummary {
  const packageJson = readJson('package.json')
  const hasPgDriver = Boolean(packageJson?.dependencies?.pg || packageJson?.devDependencies?.pg)
  const hasPostgresDialect = Boolean(
    packageJson?.dependencies?.['drizzle-orm'] &&
      (readText('src/db/client.ts').includes('drizzle-orm/postgres-js') ||
        readText('src/db/client.ts').includes('drizzle-orm/node-postgres') ||
        readText('src/db/client.ts').includes('drizzle-orm/postgres-js')),
  )
  const sqliteFirst = readText('src/db/client.ts').includes("better-sqlite3")
  const bootstrapPathDefined = existsSync('docs/paac-postgresql-bootstrap.md')

  const checks: PaacPostgresqlBootstrapCheck[] = [
    {
      id: 'sqlite-first-runtime',
      title: 'SQLite-first runtime',
      target: 'Current default runtime should remain SQLite while PAAC-120 stays a planning item.',
      status: sqliteFirst ? 'pass' : 'fail',
      current: sqliteFirst ? 'better-sqlite3 is still the default runtime' : 'SQLite default runtime not detected',
      evidence: ['src/db/client.ts', 'src/db/bootstrap.ts'],
    },
    {
      id: 'pg-driver',
      title: 'PostgreSQL driver presence',
      target: 'A PostgreSQL driver must exist before runtime switch work can start.',
      status: hasPgDriver ? 'pass' : 'warn',
      current: hasPgDriver ? 'pg dependency present' : 'pg dependency not declared',
      evidence: hasPgDriver ? ['package.json'] : ['package.json', 'no pg dependency declared'],
    },
    {
      id: 'postgres-dialect',
      title: 'Postgres dialect wiring',
      target: 'Drizzle/Postgres dialect entrypoint should be present before a switch.',
      status: hasPostgresDialect ? 'pass' : 'warn',
      current: hasPostgresDialect ? 'postgres dialect wiring detected' : 'sqlite-only drizzle client',
      evidence: ['src/db/client.ts', 'src/db/schema.ts'],
    },
    {
      id: 'bootstrap-plan',
      title: 'Bootstrap plan exists',
      target: 'A bootstrap plan must define the future migration order and rollback boundary.',
      status: bootstrapPathDefined ? 'pass' : 'fail',
      current: bootstrapPathDefined ? 'bootstrap plan documented' : 'bootstrap plan missing',
      evidence: ['docs/paac-postgresql-bootstrap.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    sqliteFirst,
    pgDriverPresent: hasPgDriver,
    postgresDialectPresent: hasPostgresDialect,
    bootstrapPathDefined,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'package.json',
      'src/db/client.ts',
      'src/db/bootstrap.ts',
      'docs/paac-postgresql-bootstrap.md',
    ],
  }
}

function readJson(path: string): { dependencies?: Record<string, string>; devDependencies?: Record<string, string> } | null {
  try {
    return JSON.parse(readText(path)) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
  } catch {
    return null
  }
}

function readText(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return ''
  }
}
