import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'

export interface OpenBaoEsoGateCheck {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export interface OpenBaoEsoGateSummary {
  localSecretBoundaryPresent: boolean
  apiKeyAndOauthSecretPresent: boolean
  webhookSecretPresent: boolean
  externalSecretPlatformPresent: boolean
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: OpenBaoEsoGateCheck[]
  evidence: string[]
}

export function summarizeOpenBaoEsoGate(
  settingsServiceText = readText('src/server/settings-service.ts'),
  mcpOauthText = readText('src/server/mcp-oauth.ts'),
  mobileAuthText = readText('src/server/mobile-auth.ts'),
  boundaryText = readText('docs/paac-openbao-eso.md'),
): OpenBaoEsoGateSummary {
  const localSecretBoundaryPresent = existsSync('src/server/settings-service.ts') && settingsServiceText.length > 0
  const apiKeyAndOauthSecretPresent =
    /api key|oauth|secret/i.test(settingsServiceText) || /oauth/i.test(mcpOauthText)
  const webhookSecretPresent = /webhook/i.test(settingsServiceText) || /webhook/i.test(boundaryText)
  const externalSecretPlatformPresent =
    existsSync('src/server/openbao.ts') ||
    existsSync('src/server/eso.ts') ||
    existsSync('src/app/api/openbao') ||
    existsSync('src/app/api/eso')

  const checks: OpenBaoEsoGateCheck[] = [
    {
      id: 'local-secret-boundary',
      title: 'Local secret boundary',
      target: 'Local secret boundary should stay visible while OpenBao / ESO is absent.',
      status: localSecretBoundaryPresent ? 'pass' : 'fail',
      current: localSecretBoundaryPresent ? 'local secret boundary present' : 'local secret boundary missing',
      evidence: ['src/server/settings-service.ts'],
    },
    {
      id: 'api-key-oauth-secret',
      title: 'API key / OAuth secret',
      target: 'API key / OAuth secret handling should remain checkable.',
      status: apiKeyAndOauthSecretPresent ? 'pass' : 'warn',
      current: apiKeyAndOauthSecretPresent ? 'api key / OAuth secret boundary present' : 'api key / OAuth secret boundary not detected',
      evidence: ['src/server/settings-service.ts', 'src/server/mcp-oauth.ts'],
    },
    {
      id: 'webhook-secret',
      title: 'Webhook secret',
      target: 'Webhook secret handling should remain checkable.',
      status: webhookSecretPresent ? 'pass' : 'warn',
      current: webhookSecretPresent ? 'webhook secret boundary present' : 'webhook secret boundary not detected',
      evidence: ['src/server/settings-service.ts', 'docs/paac-openbao-eso.md'],
    },
    {
      id: 'external-secret-platform',
      title: 'External secret platform',
      target: 'OpenBao / ESO runtime should be present before migration can be marked complete.',
      status: externalSecretPlatformPresent ? 'pass' : 'warn',
      current: externalSecretPlatformPresent ? 'external secret platform detected' : 'external secret platform not detected',
      evidence: ['docs/paac-openbao-eso.md'],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    localSecretBoundaryPresent,
    apiKeyAndOauthSecretPresent,
    webhookSecretPresent,
    externalSecretPlatformPresent,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      'src/server/settings-service.ts',
      'src/server/mcp-oauth.ts',
      'src/server/mobile-auth.ts',
      'docs/paac-openbao-eso.md',
      'docs/paac-openbao-eso-operator.md',
    ],
  }
}

export function getOpenBaoEsoGateSummary(): OpenBaoEsoGateSummary {
  return summarizeOpenBaoEsoGate()
}

function readText(relPath: string): string {
  try {
    return readFileSync(relPath, 'utf8')
  } catch {
    return ''
  }
}
