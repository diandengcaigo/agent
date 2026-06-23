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

