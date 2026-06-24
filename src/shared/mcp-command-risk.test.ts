import { describe, expect, it } from 'vitest'

import { assessMcpCommandRisk } from './mcp-command-risk'

describe('assessMcpCommandRisk', () => {
  it('returns low risk for a direct MCP server command', () => {
    expect(
      assessMcpCommandRisk({
        transport: 'stdio',
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', 'E:\\workspace'],
      }),
    ).toEqual({ level: 'low', reasons: [] })
  })

  it('flags shell wrappers as medium risk', () => {
    const risk = assessMcpCommandRisk({
      transport: 'stdio',
      command: 'bash',
      args: ['-c', 'node server.js'],
    })

    expect(risk.level).toBe('medium')
    expect(risk.reasons.join('\n')).toContain('shell')
  })

  it('flags destructive shell payloads as high risk', () => {
    const risk = assessMcpCommandRisk({
      transport: 'stdio',
      command: 'powershell',
      args: ['-NoProfile', '-Command', 'Remove-Item -Recurse -Force E:\\workspace'],
    })

    expect(risk.level).toBe('high')
    expect(risk.reasons.join('\n')).toContain('destructive')
  })

  it('flags encoded PowerShell commands as high risk', () => {
    const risk = assessMcpCommandRisk({
      transport: 'stdio',
      command: 'powershell.exe',
      args: ['-EncodedCommand', 'SQBFAFgA'],
    })

    expect(risk.level).toBe('high')
    expect(risk.reasons.join('\n')).toContain('encoded')
  })

  it('does not warn for SSE servers', () => {
    expect(
      assessMcpCommandRisk({
        transport: 'sse',
        url: 'https://example.com/sse',
      }),
    ).toEqual({ level: 'low', reasons: [] })
  })
})
