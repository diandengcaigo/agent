export function parseWorkspacePathAllowlist(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\n,，]+/)
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  )
}

export function formatWorkspacePathAllowlist(value: readonly string[] | null | undefined): string {
  return (value ?? []).join('\n')
}

export interface WorkspacePathAllowlistDescription {
  restricted: boolean
  label: string
  paths: string[]
  overflowCount: number
}

export function describeWorkspacePathAllowlist(
  value: readonly string[] | null | undefined,
  maxVisiblePaths = 3,
): WorkspacePathAllowlistDescription {
  const paths = value ?? []
  if (paths.length === 0) {
    return {
      restricted: false,
      label: 'Full workspace',
      paths: ['workspace/*'],
      overflowCount: 0,
    }
  }

  const visibleCount = Math.max(0, maxVisiblePaths)
  return {
    restricted: true,
    label: `Limited to ${paths.length} path${paths.length === 1 ? '' : 's'}`,
    paths: paths.slice(0, visibleCount),
    overflowCount: Math.max(0, paths.length - visibleCount),
  }
}
