import { describe, expect, it } from 'vitest'

import { assertMcpServerCommandRiskAcknowledged, validateMcpServerConfig } from './mcp-service'

describe('mcp-service config validation', () => {
  it('accepts a valid stdio server config', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'filesystem',
        transport: 'stdio',
        command: 'npx',
        trust: 'ask',
      }),
    ).not.toThrow()
  })

  it('accepts a valid SSE server config', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'docs',
        transport: 'sse',
        url: 'https://example.com/sse',
        trust: 'always',
      }),
    ).not.toThrow()
  })

  it('rejects invalid namespace names', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'Bad-Name',
        transport: 'stdio',
        command: 'node',
      }),
    ).toThrow('名称只能包含小写英文字母、数字、下划线')
  })

  it('rejects reserved namespace names', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'agenthub',
        transport: 'stdio',
        command: 'node',
      }),
    ).toThrow('agenthub 是保留 MCP 命名空间')
  })

  it('rejects transport-specific missing endpoints', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'filesystem',
        transport: 'stdio',
        command: '',
      }),
    ).toThrow('stdio 模式必须填写 command')

    expect(() =>
      validateMcpServerConfig({
        name: 'docs',
        transport: 'sse',
        url: '',
      }),
    ).toThrow('SSE 模式必须填写 url')
  })

  it('validates OAuth client credentials config for SSE servers', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'sse',
        url: 'https://example.com/sse',
        authType: 'oauth_client_credentials',
        oauthClientId: '',
        oauthClientSecret: 'secret',
      }),
    ).toThrow('OAuth client_credentials requires client id and client secret')

    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'stdio',
        command: 'node',
        authType: 'oauth_client_credentials',
        oauthClientId: 'client',
        oauthClientSecret: 'secret',
      }),
    ).toThrow('OAuth is only supported for SSE MCP servers')

    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'sse',
        url: 'https://example.com/sse',
        headers: { Authorization: 'Bearer ${TOKEN}' },
        authType: 'oauth_client_credentials',
        oauthClientId: 'client',
        oauthClientSecret: 'secret',
      }),
    ).toThrow('OAuth MCP servers cannot also define static headers')
  })

  it('validates browser OAuth config for SSE servers', () => {
    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'sse',
        url: 'https://example.com/sse',
        authType: 'oauth_authorization_code',
        oauthClientId: '',
        oauthRedirectUri: 'http://localhost:3000/api/mcp-servers/oauth/callback',
      }),
    ).toThrow('OAuth authorization_code requires client id')

    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'stdio',
        command: 'node',
        authType: 'oauth_authorization_code',
        oauthClientId: 'client',
      }),
    ).toThrow('Browser OAuth is only supported for SSE MCP servers')

    expect(() =>
      validateMcpServerConfig({
        name: 'remote',
        transport: 'sse',
        url: 'https://example.com/sse',
        authType: 'oauth_authorization_code',
        oauthClientId: 'client',
        oauthRedirectUri: 'not-a-url',
      }),
    ).toThrow('OAuth redirect URI must be a valid http(s) URL')
  })
})

describe('mcp-service command risk acknowledgement', () => {
  it('rejects risky stdio commands until the user acknowledges the risk', () => {
    expect(() =>
      assertMcpServerCommandRiskAcknowledged({
        transport: 'stdio',
        command: 'cmd.exe',
        args: ['/c', 'del /s /q E:\\workspace'],
        riskAcknowledged: false,
      }),
    ).toThrow('MCP server command risk requires acknowledgement')
  })

  it('accepts risky stdio commands after explicit acknowledgement', () => {
    expect(() =>
      assertMcpServerCommandRiskAcknowledged({
        transport: 'stdio',
        command: 'cmd.exe',
        args: ['/c', 'del /s /q E:\\workspace'],
        riskAcknowledged: true,
      }),
    ).not.toThrow()
  })
})
