import { createHash } from 'node:crypto'

import type { IndustryPackInstallationView } from '@/server/v8/industry-packs'

export type CapabilityVerificationStatus = 'verified' | 'warn' | 'failed' | 'pending'
export type CapabilityRevocationStatus = 'active' | 'revoked'

export interface CapabilityTrustMetadata {
  publisher: string
  issuer: string
  artifactDigest: string
  verificationStatus: CapabilityVerificationStatus
  revocationStatus: CapabilityRevocationStatus
  evidenceRefs: string[]
  versionTrustChain: string[]
}

export interface SkillTrustSource {
  id: string
  name: string
  description: string
  agentId: string | null
  updatedAt: number
}

export interface PackTrustSource {
  slug: string
  name: string
  publisher: string
  latestVersion: string
  manifestHash: string
  checksum: string
  evidenceRefs: string[]
}

export function buildSkillTrustMetadata(input: SkillTrustSource): CapabilityTrustMetadata {
  const publisher = input.agentId ?? 'global'
  const issuer = 'V8 Skill Evolution Registry'
  const artifactDigest = hashTrustPayload(['skill', input.id, input.name, input.description, input.updatedAt, publisher])

  return {
    publisher,
    issuer,
    artifactDigest,
    verificationStatus: input.agentId ? 'warn' : 'verified',
    revocationStatus: 'active',
    evidenceRefs: [`skill:${input.id}`, 'src/server/skill-service.ts', 'src/db/schema.ts#agent_skills'],
    versionTrustChain: [`skill:${input.id}@current`, `skill:${input.id}@${input.updatedAt}`, `digest:${artifactDigest.slice(0, 12)}`],
  }
}

export function buildPackTrustMetadata(
  pack: PackTrustSource,
  installation: IndustryPackInstallationView | undefined,
): CapabilityTrustMetadata {
  const issuer = 'V8 Industry Pack Registry'
  const verificationStatus = installation ? mapPackVerificationStatus(installation) : 'verified'
  const revocationStatus = installation?.installation.status === 'uninstalled' ? 'revoked' : 'active'
  const artifactDigest = pack.manifestHash

  return {
    publisher: pack.publisher,
    issuer,
    artifactDigest,
    verificationStatus,
    revocationStatus,
    evidenceRefs: [
      ...pack.evidenceRefs,
      'src/server/v8/industry-packs/industry-pack-service.ts',
      'src/db/schema.ts#industry_pack_installations',
    ],
    versionTrustChain: [
      `pack:${pack.slug}@${pack.latestVersion}`,
      `manifest:${pack.manifestHash.slice(0, 12)}`,
      `checksum:${pack.checksum.slice(0, 12)}`,
      installation ? `install:${installation.installation.id}` : 'install:none',
    ],
  }
}

function mapPackVerificationStatus(installation: IndustryPackInstallationView): CapabilityVerificationStatus {
  switch (installation.validation.status) {
    case 'PASS':
      return 'verified'
    case 'WARN':
      return 'warn'
    case 'FAIL':
      return 'failed'
    default:
      return 'pending'
  }
}

function hashTrustPayload(parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}
