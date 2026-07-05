import { getKeycloakOryPolisGateSummary } from './keycloak-ory-polis-gate'

export interface KeycloakOryPolisSummary {
  localAuthBoundaryPresent: boolean
  oauthPkcePresent: boolean
  mobileAuthPresent: boolean
  externalIamPresent: boolean
  migrationReady: boolean
  status: 'pass' | 'warn' | 'fail'
  current: string
  controls: string[]
  evidence: string[]
}

export function getKeycloakOryPolisSummary(): KeycloakOryPolisSummary {
  const gate = getKeycloakOryPolisGateSummary()

  return {
    localAuthBoundaryPresent: gate.localAuthBoundaryPresent,
    oauthPkcePresent: gate.oauthPkcePresent,
    mobileAuthPresent: gate.mobileAuthPresent,
    externalIamPresent: gate.externalIamPresent,
    migrationReady: false,
    status: 'warn',
    current: gate.externalIamPresent
      ? 'External IAM signals exist, but current runtime still keeps local auth as the default path.'
      : 'Local auth remains the default path; external IAM is still a future migration plan.',
    controls: [
      'Keep local auth, OAuth / PKCE and mobile token boundaries visible.',
      'Treat Keycloak / Ory Polis as future unified IAM only.',
      'Do not mark external IAM complete until the runtime path is actually present.',
    ],
    evidence: [
      'docs/paac-keycloak-ory-polis.md',
      'docs/paac-keycloak-ory-polis-operator.md',
      'docs/paac-keycloak-ory-polis-gate.md',
      'src/server/keycloak-ory-polis-gate.ts',
    ],
  }
}
