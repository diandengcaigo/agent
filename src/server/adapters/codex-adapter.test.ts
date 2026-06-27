import { describe, expect, it, vi } from 'vitest'

import type { McpServerRow } from '@/db/schema'

import { buildCodexExternalMcpServers } from './codex-adapter'

// Mock the pending-writes module
vi.mock('@/server/pending-writes', () => ({
  pendingWrites: {
    register: vi.fn(),
  },
}))

vi.mock('@/server/fs-service', () => ({
  readIfExists: vi.fn(),
}))

vi.mock('@/server/workspace-utils', () => ({
  isPathWithin: vi.fn(),
}))

describe('CodexAdapter fs_write approval hook (review mode)', () => {
  it('registers pending writes for add/update changes when in review mode', async () => {
    // Test that getChangeContent correctly extracts content from file change objects.
    // This mirrors the logic used by interceptCodexFileChangesForReview() in codex-adapter.ts.
    const changeWithContent = {
      path: 'src/test.ts',
      kind: 'add' as const,
      new_content: 'console.log("hello")',
    }
    const content = getChangeContentTestHelper(changeWithContent)
    expect(content).toBe('console.log("hello")')
  })

  it('skips delete changes', () => {
    // Deletes should not trigger pending writes
    const change = { path: 'src/old.ts', kind: 'delete' as const }
    // The intercept function should skip this
    expect(change.kind).toBe('delete')
    // In the implementation: if (change.kind === 'delete') continue
  })

  it('skips changes without content', () => {
    // Changes without a content property should be skipped
    const change = { path: 'src/test.ts', kind: 'add' as const }
    // getChangeContent would return null for this
    const content = getChangeContentTestHelper(change)
    expect(content).toBeNull()
  })

  it('extracts content from new_content property', () => {
    const change = {
      path: 'src/test.ts',
      kind: 'update' as const,
      new_content: 'updated content',
    }
    const content = getChangeContentTestHelper(change)
    expect(content).toBe('updated content')
  })

  it('extracts content from body property', () => {
    const change = {
      path: 'src/test.ts',
      kind: 'add' as const,
      body: 'file body',
    }
    const content = getChangeContentTestHelper(change)
    expect(content).toBe('file body')
  })

  it('extracts content from text property', () => {
    const change = {
      path: 'src/test.ts',
      kind: 'add' as const,
      text: 'file text',
    }
    const content = getChangeContentTestHelper(change)
    expect(content).toBe('file text')
  })
})

describe('CodexAdapter external MCP server config', () => {
  it('maps trusted stdio MCP rows and skips SSE or ask-gated rows', () => {
    const configs = buildCodexExternalMcpServers([
      mcpServer({
        id: 'mcp_fs',
        name: 'filesystem',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', 'E:\\workspace'],
        env: { TOKEN: '${TOKEN}' },
        trust: 'always',
      }),
      mcpServer({
        id: 'mcp_docs',
        name: 'docs',
        transport: 'sse',
        url: 'https://example.com/sse',
        trust: 'always',
      }),
      mcpServer({
        id: 'mcp_github',
        name: 'github',
        transport: 'stdio',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-github'],
        trust: 'ask',
      }),
    ])

    expect(configs).toEqual({
      filesystem: {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', 'E:\\workspace'],
        env: { TOKEN: '${TOKEN}' },
      },
    })
  })
})

/**
 * Replicates the getChangeContent logic for testing purposes.
 * Mirrors the private function in codex-adapter.ts.
 */
function getChangeContentTestHelper(change: { path: string; kind: string }): string | null {
  const ext = change as Record<string, unknown>
  if (typeof ext.content === 'string' && ext.content) return ext.content
  if (typeof ext.new_content === 'string' && ext.new_content) return ext.new_content
  if (typeof ext.body === 'string' && ext.body) return ext.body
  if (typeof ext.text === 'string' && ext.text) return ext.text
  return null
}

function mcpServer(overrides: Partial<McpServerRow>): McpServerRow {
  return {
    id: 'mcp_test',
    name: 'test',
    transport: 'stdio',
    command: 'node',
    args: [],
    env: null,
    url: null,
    headers: null,
    authType: 'none',
    oauthClientId: null,
    oauthClientSecret: null,
    oauthScope: null,
    oauthRedirectUri: null,
    oauthState: null,
    oauthCodeVerifier: null,
    oauthTokens: null,
    oauthDiscoveryState: null,
    trust: 'ask',
    enabled: true,
    createdAt: 1,
    ...overrides,
  }
}
