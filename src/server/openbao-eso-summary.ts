import { getOpenBaoEsoGateSummary } from './openbao-eso-gate'

export interface OpenBaoEsoSummary {
  localSecretBoundaryPresent: boolean
  apiKeyAndOauthSecretPresent: boolean
  webhookSecretPresent: boolean
  externalSecretPlatformPresent: boolean
  migrationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getOpenBaoEsoSummary(): OpenBaoEsoSummary {
  const gate = getOpenBaoEsoGateSummary()

  return {
    localSecretBoundaryPresent: gate.localSecretBoundaryPresent,
    apiKeyAndOauthSecretPresent: gate.apiKeyAndOauthSecretPresent,
    webhookSecretPresent: gate.webhookSecretPresent,
    externalSecretPlatformPresent: gate.externalSecretPlatformPresent,
    migrationReady: false,
    status: 'warn',
    current: gate.externalSecretPlatformPresent
      ? 'External secret platform signals exist, but current runtime still keeps local secret boundaries as default.'
      : 'Local secret boundaries remain the default path; OpenBao / ESO is still a future migration plan.',
    controls: [
      'Keep local secret boundaries visible in settings and route handlers.',
      'Treat OpenBao / ESO as future secret platform only.',
      'Do not mark secret platform migration complete until runtime wiring exists.',
    ],
    evidence: [
      'docs/paac-openbao-eso.md',
      'docs/paac-openbao-eso-operator.md',
      'docs/paac-openbao-eso-gate.md',
      'src/server/openbao-eso-gate.ts',
    ],
  }
}
