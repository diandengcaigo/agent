import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface SupplyChainDependencyEntry {
  name: string
  version: string
  source: 'dependencies' | 'devDependencies'
}

export interface SupplyChainSummary {
  packageName: string
  packageVersion: string
  license: string
  lockfilePresent: boolean
  directDependencyCount: number
  devDependencyCount: number
  totalDeclaredDependencyCount: number
  topDependencies: SupplyChainDependencyEntry[]
  controls: string[]
  sbomReady: boolean
  provenanceReady: boolean
  vulnerabilityScanReady: boolean
}

export function getSupplyChainSummary(): SupplyChainSummary {
  const packageJson = readPackageJson()
  const deps = buildDependencyEntries(packageJson.dependencies, 'dependencies')
  const devDeps = buildDependencyEntries(packageJson.devDependencies, 'devDependencies')
  const allEntries = [...deps, ...devDeps]

  return {
    packageName: packageJson.name ?? 'unknown',
    packageVersion: packageJson.version ?? '0.0.0',
    license: packageJson.license ?? 'unknown',
    lockfilePresent: existsSync(join(process.cwd(), 'pnpm-lock.yaml')),
    directDependencyCount: deps.length,
    devDependencyCount: devDeps.length,
    totalDeclaredDependencyCount: allEntries.length,
    topDependencies: allEntries.slice(0, 12),
    controls: [
      'Direct dependency list is derived from package.json.',
      'Lockfile presence is checked against pnpm-lock.yaml.',
      'Release evidence stays in docs/validation/.',
      'Supply chain baseline is reviewed through docs and management control surface.',
      'Provenance remains awaiting external attestation until an explicit evidence path is present.',
    ],
    sbomReady: allEntries.length > 0 && existsSync(join(process.cwd(), 'pnpm-lock.yaml')),
    provenanceReady: false,
    vulnerabilityScanReady: existsSync(join(process.cwd(), 'pnpm-lock.yaml')),
  }
}

function readPackageJson(): {
  name?: string
  version?: string
  license?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
} {
  const raw = readFileSync(join(process.cwd(), 'package.json'), 'utf8')
  return JSON.parse(raw) as {
    name?: string
    version?: string
    license?: string
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
}

function buildDependencyEntries(
  dependencies: Record<string, string> | undefined,
  source: SupplyChainDependencyEntry['source'],
): SupplyChainDependencyEntry[] {
  return Object.entries(dependencies ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => ({ name, version, source }))
}
