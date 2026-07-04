import { eq } from 'drizzle-orm'
import {
  auth,
  type AuthResult,
  type OAuthDiscoveryState,
  type OAuthClientProvider,
} from '@modelcontextprotocol/sdk/client/auth.js'
import {
  type OAuthClientInformationMixed,
  type OAuthClientMetadata,
  type OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js'

import { db, schema } from '@/db/client'
import type { McpServerRow } from '@/db/schema'

const DEFAULT_BROWSER_OAUTH_CALLBACK_PATH = '/api/mcp-servers/oauth/callback'

export class McpOAuthError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'MCP_SERVER_NOT_FOUND'
      | 'MCP_SERVER_NOT_BROWSER_OAUTH'
      | 'MCP_SERVER_MISSING_CLIENT_ID'
      | 'MCP_SERVER_MISSING_URL'
      | 'MCP_SERVER_AUTHORIZATION_NOT_COMPLETE'
      | 'MCP_SERVER_ROW_MISSING'
      | 'MCP_SERVER_CODE_VERIFIER_MISSING',
  ) {
    super(message)
    this.name = 'McpOAuthError'
  }
}

export interface BrowserOAuthFlowStartResult {
  status: AuthResult
  authorizationUrl?: string
  redirectUri: string
}

export function resolveBrowserOAuthRedirectUri(server: McpServerRow, origin: string): string {
  if (server.oauthRedirectUri?.trim()) return server.oauthRedirectUri.trim()
  return new URL(DEFAULT_BROWSER_OAUTH_CALLBACK_PATH, origin).toString()
}

export async function prepareBrowserOAuthState(serverId: string): Promise<string> {
  const current = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, serverId) })
  if (!current) throw new McpOAuthError(`MCP server not found: ${serverId}`, 'MCP_SERVER_NOT_FOUND')
  const state = current.oauthState?.trim() || crypto.randomUUID()
  await db
    .update(schema.mcpServers)
    .set({
      oauthState: state,
      oauthCodeVerifier: null,
    })
    .where(eq(schema.mcpServers.id, serverId))
  return state
}

export async function startBrowserOAuthForServer(
  serverId: string,
  origin: string,
): Promise<BrowserOAuthFlowStartResult> {
  const server = await requireBrowserOAuthServer(serverId)
  const redirectUri = resolveBrowserOAuthRedirectUri(server, origin)
  if (!server.oauthClientId?.trim()) {
    throw new McpOAuthError('Browser OAuth requires an OAuth client id', 'MCP_SERVER_MISSING_CLIENT_ID')
  }

  if (server.oauthRedirectUri?.trim() !== redirectUri) {
    await updateServerOAuthFields(serverId, { oauthRedirectUri: redirectUri })
  }
  if (!server.oauthState?.trim()) {
    await prepareBrowserOAuthState(serverId)
  }

  let authorizationUrl: URL | undefined
  const provider = createBrowserOAuthProvider(serverId, redirectUri, (url) => {
    authorizationUrl = url
  })

  const result = await auth(provider, { serverUrl: server.url! })
  return {
    status: result,
    authorizationUrl: authorizationUrl?.toString(),
    redirectUri,
  }
}

export async function finishBrowserOAuthForServer(
  serverId: string,
  authorizationCode: string,
  origin: string,
): Promise<McpServerRow> {
  const server = await requireBrowserOAuthServer(serverId)
  const redirectUri = resolveBrowserOAuthRedirectUri(server, origin)
  const provider = createBrowserOAuthProvider(serverId, redirectUri)
  const result = await auth(provider, {
    serverUrl: server.url!,
    authorizationCode,
  })
  if (result !== 'AUTHORIZED') {
    throw new McpOAuthError('Browser OAuth authorization did not complete', 'MCP_SERVER_AUTHORIZATION_NOT_COMPLETE')
  }
  const updated = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, serverId) })
  if (!updated) throw new McpOAuthError('Browser OAuth completed but server row missing', 'MCP_SERVER_ROW_MISSING')
  return updated as unknown as McpServerRow
}

export async function findBrowserOAuthServerByState(state: string): Promise<McpServerRow | null> {
  if (!state.trim()) return null
  const row = await db.query.mcpServers.findFirst({
    where: eq(schema.mcpServers.oauthState, state),
  })
  return (row as unknown as McpServerRow | undefined) ?? null
}

export function createBrowserOAuthProvider(
  serverId: string,
  redirectUri: string,
  onRedirect?: (authorizationUrl: URL) => void,
): OAuthClientProvider {
  return {
    get redirectUrl() {
      return redirectUri
    },
    get clientMetadata(): OAuthClientMetadata {
      return {
        redirect_uris: [redirectUri],
        client_name: 'AgentHub',
      }
    },
    async state(): Promise<string> {
      const row = await loadServer(serverId)
      const state = row?.oauthState?.trim()
      if (state) return state
      return prepareBrowserOAuthState(serverId)
    },
    async clientInformation(): Promise<OAuthClientInformationMixed | undefined> {
      const row = await loadServer(serverId)
      if (!row?.oauthClientId?.trim()) return undefined
      return {
        client_id: row.oauthClientId.trim(),
        ...(row.oauthClientSecret?.trim() ? { client_secret: row.oauthClientSecret.trim() } : {}),
      }
    },
    async saveClientInformation(clientInformation: OAuthClientInformationMixed): Promise<void> {
      await updateServerOAuthFields(serverId, {
        oauthClientId: clientInformation.client_id,
        oauthClientSecret: 'client_secret' in clientInformation ? clientInformation.client_secret ?? null : null,
      })
    },
    async tokens(): Promise<OAuthTokens | undefined> {
      const row = await loadServer(serverId)
      return row?.oauthTokens ? (row.oauthTokens as OAuthTokens) : undefined
    },
    async saveTokens(tokens: OAuthTokens): Promise<void> {
      await updateServerOAuthFields(serverId, {
        oauthTokens: tokens,
        oauthState: null,
        oauthCodeVerifier: null,
      })
    },
    async redirectToAuthorization(authorizationUrl: URL): Promise<void> {
      onRedirect?.(authorizationUrl)
    },
    async saveCodeVerifier(codeVerifier: string): Promise<void> {
      await updateServerOAuthFields(serverId, { oauthCodeVerifier: codeVerifier })
    },
    async codeVerifier(): Promise<string> {
      const row = await loadServer(serverId)
      const codeVerifier = row?.oauthCodeVerifier?.trim()
      if (!codeVerifier) throw new Error('OAuth code verifier is missing')
      return codeVerifier
    },
    async saveDiscoveryState(state: OAuthDiscoveryState): Promise<void> {
      await updateServerOAuthFields(serverId, {
        oauthDiscoveryState: state as unknown as Record<string, unknown>,
      })
    },
    async discoveryState(): Promise<OAuthDiscoveryState | undefined> {
      const row = await loadServer(serverId)
      return row?.oauthDiscoveryState ? (row.oauthDiscoveryState as unknown as OAuthDiscoveryState) : undefined
    },
    async invalidateCredentials(scope: 'all' | 'client' | 'tokens' | 'verifier' | 'discovery'): Promise<void> {
      const patch: Partial<{
        oauthTokens: OAuthTokens | null
        oauthCodeVerifier: string | null
        oauthDiscoveryState: Record<string, unknown> | null
        oauthState: string | null
      }> = {}
      if (scope === 'all' || scope === 'tokens') {
        patch.oauthTokens = null
        patch.oauthState = null
      }
      if (scope === 'all' || scope === 'verifier') patch.oauthCodeVerifier = null
      if (scope === 'all' || scope === 'discovery') patch.oauthDiscoveryState = null
      await updateServerOAuthFields(serverId, patch)
    },
  }
}

async function requireBrowserOAuthServer(serverId: string): Promise<McpServerRow> {
  const row = await loadServer(serverId)
  if (!row) throw new McpOAuthError(`MCP server not found: ${serverId}`, 'MCP_SERVER_NOT_FOUND')
  if (row.transport !== 'sse') {
    throw new McpOAuthError('Browser OAuth is only supported for SSE MCP servers', 'MCP_SERVER_NOT_BROWSER_OAUTH')
  }
  if (row.authType !== 'oauth_authorization_code') {
    throw new McpOAuthError(
      'Browser OAuth is only enabled for oauth_authorization_code servers',
      'MCP_SERVER_NOT_BROWSER_OAUTH',
    )
  }
  if (!row.url?.trim()) throw new McpOAuthError('SSE MCP server url is required', 'MCP_SERVER_MISSING_URL')
  return row
}

async function loadServer(serverId: string): Promise<McpServerRow | null> {
  const row = await db.query.mcpServers.findFirst({ where: eq(schema.mcpServers.id, serverId) })
  return (row as unknown as McpServerRow | undefined) ?? null
}

async function updateServerOAuthFields(
  serverId: string,
  patch: Partial<{
    oauthClientId: string | null
    oauthClientSecret: string | null
    oauthTokens: OAuthTokens | null
    oauthCodeVerifier: string | null
    oauthDiscoveryState: Record<string, unknown> | null
    oauthState: string | null
    oauthRedirectUri: string | null
  }>,
): Promise<void> {
  await db.update(schema.mcpServers).set(patch).where(eq(schema.mcpServers.id, serverId))
}
