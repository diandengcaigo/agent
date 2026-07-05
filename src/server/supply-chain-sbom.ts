import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import type { SupplyChainDependencyEntry } from './supply-chain-summary'

export interface SupplyChainSbomComponent extends SupplyChainDependencyEntry {
  kind: 'runtime' | 'development'
}

export interface SupplyChainSbomFragment {
  format: 'paac-sbom-fragment-v1'
  generatedAt: number
  packageName: string
  packageVersion: string
  lockfilePresent: boolean
  componentCount: number
  components: SupplyChainSbomComponent[]
  ready: boolean
  controls: string[]
  evidence: string[]
}

export function getSupplyChainSbomFragment(): SupplyChainSbomFragment {
  const packageJson = readPackageJson()
  const components = [
    ...buildComponents(packageJson.dependencies, 'runtime'),
    ...buildComponents(packageJson.devDependencies, 'development'),
  ]
  const lockfilePresent = existsSync(join(process.cwd(), 'pnpm-lock.yaml'))

  return {
    format: 'paac-sbom-fragment-v1',
    generatedAt: Date.now(),
    packageName: packageJson.name ?? 'unknown',
    packageVersion: packageJson.version ?? '0.0.0',
    lockfilePresent,
    componentCount: components.length,
    components,
    ready: lockfilePresent && components.length > 0,
    controls: [
      'Component inventory is derived from package.json dependencies.',
      'Lockfile presence is checked against pnpm-lock.yaml.',
      'This fragment is a local evidence export, not a full external SBOM attestation.',
      'Provenance attestation and audit gates remain the next supply-chain hardening step.',
    ],
    evidence: [
      'package.json',
      'pnpm-lock.yaml',
      'src/server/supply-chain-summary.ts',
      'src/app/api/supply-chain/summary/route.ts',
      'src/app/api/supply-chain/sbom/route.ts',
      'docs/paac-supply-chain.md',
    ],
  }
}

function readPackageJson(): {
  name?: string
  version?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
} {
  const raw = readFileSync(join(process.cwd(), 'package.json'), 'utf8')
  return JSON.parse(raw) as {
    name?: string
    version?: string
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
}

function buildComponents(
  dependencies: Record<string, string> | undefined,
  kind: SupplyChainSbomComponent['kind'],
): SupplyChainSbomComponent[] {
  return Object.entries(dependencies ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => ({
      name,
      version,
      source: kind === 'runtime' ? 'dependencies' : 'devDependencies',
      kind,
    }))
}
