import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'

import { bootstrapDatabase } from './bootstrap'

describe('database bootstrap multi-agent fusion tables', () => {
  it('creates dispatch, task event, and pending handoff tables', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const rows = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]

    expect(rows.map((row) => row.name)).toContain('dispatch_tasks')
    expect(rows.map((row) => row.name)).toContain('task_events')
    expect(rows.map((row) => row.name)).toContain('pending_handoffs')
  })

  it('creates agent workspace path allowlist column with empty default', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const columns = sqlite.prepare('PRAGMA table_info(agents)').all() as {
      name: string
      dflt_value: string | null
    }[]
    const allowlistColumn = columns.find((column) => column.name === 'workspace_path_allowlist')
    const builtin = sqlite
      .prepare('SELECT workspace_path_allowlist FROM agents WHERE id = ?')
      .get('ag_orchestrator') as { workspace_path_allowlist: string }

    expect(allowlistColumn).toMatchObject({ name: 'workspace_path_allowlist' })
    expect(JSON.parse(builtin.workspace_path_allowlist)).toEqual([])
  })

  it('creates external MCP server tables and agent opt-in column with empty defaults', () => {
    const sqlite = new Database(':memory:')
    bootstrapDatabase(sqlite)

    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as { name: string }[]
    const agentColumns = sqlite.prepare('PRAGMA table_info(agents)').all() as {
      name: string
      dflt_value: string | null
    }[]
    const mcpColumns = sqlite.prepare('PRAGMA table_info(mcp_servers)').all() as {
      name: string
    }[]
    const builtin = sqlite
      .prepare('SELECT mcp_server_ids FROM agents WHERE id = ?')
      .get('ag_orchestrator') as { mcp_server_ids: string }

    expect(tables.map((row) => row.name)).toContain('mcp_servers')
    expect(agentColumns.find((column) => column.name === 'mcp_server_ids')).toMatchObject({
      name: 'mcp_server_ids',
    })
    expect(mcpColumns.map((column) => column.name)).toEqual([
      'id',
      'name',
      'transport',
      'command',
      'args',
      'env',
      'url',
      'headers',
      'auth_type',
      'oauth_client_id',
      'oauth_client_secret',
      'oauth_scope',
      'trust',
      'enabled',
      'created_at',
    ])
    expect(JSON.parse(builtin.mcp_server_ids)).toEqual([])
  })
})
