import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface KeycloakOryPolisGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface KeycloakOryPolisGateSummary {
  localAuthBoundaryPresent: boolean
  oauthPkcePresent: boolean
  mobileAuthPresent: boolean
  externalIamPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: KeycloakOryPolisGateCheck[]
  evidence: string[]
}

export function summarizeKeycloakOryPolisGate(
  settingsDialogText = readText('src/components/settings-dialog.tsx'),
  mcpOauthText = readText('src/server/mcp-oauth.ts'),
  mobileAuthText = readText('src/server/mobile-auth.ts'),
  boundaryText = readText('docs/paac-keycloak-ory-polis.md'),
): KeycloakOryPolisGateSummary {
  const localAuthBoundaryPresent = existsSync('src/components/settings-dialog.tsx') && settingsDialogText.length > 0
  const oauthPkcePresent = /pkce|oauth/i.test(mcpOauthText)
  const mobileAuthPresent = /token|auth/i.test(mobileAuthText)
  const externalIamPresent =
    existsSync('src/app/api/auth') ||
    existsSync('src/server/keycloak.ts') ||
    existsSync('src/server/ory.ts') ||
    existsSync('src/server/polis.ts')

  const checks: KeycloakOryPolisGateCheck[] = [
    {
      id: 'local-auth-boundary',
      title: 'Local auth boundary',
      target: 'Local auth boundary should stay visible while external IAM is absent.',
      status: localAuthBoundaryPresent ? 'pass' : 'fail',
      current: localAuthBoundaryPresent ? 'local auth boundary present' : 'local auth boundary missing',
      evidence: ['src/components/settings-dialog.tsx'],
    },
    {
      id: 'oauth-pkce',
      title: 'OAuth / PKCE',
      target: 'OAuth / PKCE boundary should remain checkable.',
      status: oauthPkcePresent ? 'pass' : 'warn',
      current: oauthPkcePresent ? 'OAuth / PKCE boundary present' : 'OAuth / PKCE boundary not detected',
      evidence: ['src/server/mcp-oauth.ts'],
    },
    {
      id: 'mobile-auth',
      title: 'Mobile auth',
      target: 'Mobile token boundary should remain checkable.',
      status: mobileAuthPresent ? 'pass' : 'warn',
      current: mobileAuthPresent ? 'mobile auth boundary present' : 'mobile auth boundary not detected',
      evidence: ['src/server/mobile-auth.ts', 'src/app/api/settings/mobile-token/route.ts'],
    },
    {
      id: 'external-iam',
      title: 'External IAM',
      target: 'Keycloak / Ory Polis runtime should be present before migration can be marked complete.',
      status: externalIamPresent ? 'pass' : 'warn',
      current: externalIamPresent ? 'external IAM runtime detected' : 'external IAM runtime not detected',
      evidence: ['docs/paac-keycloak-ory-polis.md', 'src/app/api/settings/mobile-token/route.ts'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    localAuthBoundaryPresent,
    oauthPkcePresent,
    mobileAuthPresent,
    externalIamPresent,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/components/settings-dialog.tsx',
      'src/server/mcp-oauth.ts',
      'src/server/mobile-auth.ts',
      'src/app/api/settings/mobile-token/route.ts',
      'docs/paac-keycloak-ory-polis.md',
    ],
  }
}

export function getKeycloakOryPolisGateSummary(): KeycloakOryPolisGateSummary {
  return summarizeKeycloakOryPolisGate()
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}
