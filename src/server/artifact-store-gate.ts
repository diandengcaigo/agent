import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { listArtifacts, type ArtifactWithMeta } from '@/server/artifact-service'

export type ArtifactStoreGateCheck = {
  id: string
  title: string
  target: string
  status: 'pass' | 'warn' | 'fail' | 'n/a'
  current: string
  evidence: string[]
}

export type ArtifactStoreGateSummary = {
  totalArtifacts: number
  versionedArtifacts: number
  versionChains: number
  typeCounts: Array<{ type: string; count: number }>
  latestArtifact: {
    id: string
    title: string
    type: string
    version: number
    conversationTitle: string | null
  } | null
  totalSignals: number
  passedSignals: number
  failedSignals: number
  checks: ArtifactStoreGateCheck[]
  evidence: string[]
}

const ARTIFACT_ROUTE_FILES = [
  'src/app/api/artifacts/route.ts',
  'src/app/api/artifacts/[id]/route.ts',
  'src/app/api/artifacts/[id]/versions/route.ts',
  'src/app/api/artifacts/[id]/export/route.ts',
]

const ARTIFACT_UI_FILES = [
  'src/components/artifact-library.tsx',
  'src/components/artifact-preview-panel.tsx',
  'src/app/page.tsx',
]

const ARTIFACT_CORE_FILES = ['src/server/artifact-service.ts', 'src/server/artifact-content.ts']

export async function getArtifactStoreGateSummary(): Promise<ArtifactStoreGateSummary> {
  return summarizeArtifactStoreGate(await listArtifacts())
}

export function summarizeArtifactStoreGate(artifacts: ArtifactWithMeta[]): ArtifactStoreGateSummary {
  const typeCounts = Array.from(
    artifacts.reduce((map, artifact) => {
      map.set(artifact.type, (map.get(artifact.type) ?? 0) + 1)
      return map
    }, new Map<string, number>()),
  )
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => a.type.localeCompare(b.type))

  const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]))
  const rootGroups = new Map<string, ArtifactWithMeta[]>()
  for (const artifact of artifacts) {
    const rootId = resolveRootArtifactId(artifact, byId)
    const group = rootGroups.get(rootId)
    if (group) group.push(artifact)
    else rootGroups.set(rootId, [artifact])
  }

  const versionedArtifacts = artifacts.filter((artifact) => artifact.parentArtifactId !== null).length
  const versionChains = Array.from(rootGroups.values()).filter((group) => group.length > 1).length
  const latestArtifact = artifacts.reduce<ArtifactWithMeta | null>((latest, artifact) => {
    if (!latest) return artifact
    return artifact.createdAt > latest.createdAt ? artifact : latest
  }, null)

  const routeFilesReady = ARTIFACT_ROUTE_FILES.every((file) => existsSync(join(process.cwd(), file)))
  const uiFilesReady = ARTIFACT_UI_FILES.every((file) => existsSync(join(process.cwd(), file)))
  const coreFilesReady = ARTIFACT_CORE_FILES.every((file) => existsSync(join(process.cwd(), file)))

  const checks: ArtifactStoreGateCheck[] = [
    {
      id: 'artifact-index',
      title: 'Artifact index is readable',
      target: 'Artifact rows can be listed from the shared sqlite table.',
      status: artifacts.length > 0 ? 'pass' : 'warn',
      current: `${artifacts.length} artifact row(s) indexed`,
      evidence: [`listArtifacts() returned ${artifacts.length} row(s)`],
    },
    {
      id: 'artifact-types',
      title: 'Store covers multiple content types',
      target: 'The artifact store should preserve the current mixed content surface.',
      status: typeCounts.length > 1 ? 'pass' : 'warn',
      current: typeCounts.length
        ? `${typeCounts.map((item) => `${item.type}:${item.count}`).join(', ')}`
        : 'no artifacts indexed',
      evidence: typeCounts.length
        ? typeCounts.map((item) => `${item.type}=${item.count}`)
        : ['no artifact samples are currently present'],
    },
    {
      id: 'artifact-versioning',
      title: 'Version chain is wired',
      target: 'Artifact version history and parent-child links should stay available.',
      status: versionedArtifacts > 0 ? 'pass' : 'warn',
      current: `${versionChains} version chain(s), ${versionedArtifacts} versioned row(s)`,
      evidence:
        versionedArtifacts > 0
          ? [`root groups with versions: ${versionChains}`]
          : ['no multi-version artifact sample is currently present'],
    },
    {
      id: 'artifact-surface',
      title: 'API and UI surfaces are wired',
      target: 'List, detail, version, export, preview, and library entry points should stay mounted.',
      status: routeFilesReady && uiFilesReady && coreFilesReady ? 'pass' : 'fail',
      current: routeFilesReady && uiFilesReady && coreFilesReady ? 'route + UI files present' : 'one or more artifact files missing',
      evidence: [
        ...ARTIFACT_ROUTE_FILES.map((file) => `file:${file}`),
        ...ARTIFACT_UI_FILES.map((file) => `file:${file}`),
        ...ARTIFACT_CORE_FILES.map((file) => `file:${file}`),
      ],
    },
  ]

  const passedSignals = checks.filter((check) => check.status === 'pass').length
  const failedSignals = checks.filter((check) => check.status === 'fail').length

  return {
    totalArtifacts: artifacts.length,
    versionedArtifacts,
    versionChains,
    typeCounts,
    latestArtifact: latestArtifact
      ? {
          id: latestArtifact.id,
          title: latestArtifact.title,
          type: latestArtifact.type,
          version: latestArtifact.version,
          conversationTitle: latestArtifact.conversationTitle,
        }
      : null,
    totalSignals: checks.length,
    passedSignals,
    failedSignals,
    checks,
    evidence: [
      `artifact_rows=${artifacts.length}`,
      `versioned_rows=${versionedArtifacts}`,
      `version_chains=${versionChains}`,
      ...typeCounts.map((item) => `${item.type}:${item.count}`),
    ],
  }
}

function resolveRootArtifactId(
  artifact: ArtifactWithMeta,
  byId: Map<string, ArtifactWithMeta>,
): string {
  const seen = new Set<string>([artifact.id])
  let cursor = artifact
  while (cursor.parentArtifactId) {
    if (seen.has(cursor.parentArtifactId)) break
    seen.add(cursor.parentArtifactId)
    const parent = byId.get(cursor.parentArtifactId)
    if (!parent) break
    cursor = parent
  }
  return cursor.id
}
