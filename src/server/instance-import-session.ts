import type { InstancePackage } from '@/server/instance-export-service'

export interface PendingInstanceImport {
  pkg: InstancePackage
  expiresAt: number
}

declare global {
  var __instanceImportPending: Map<string, PendingInstanceImport> | undefined
}

export function getPendingInstanceImports(): Map<string, PendingInstanceImport> {
  if (!globalThis.__instanceImportPending) {
    globalThis.__instanceImportPending = new Map()
  }
  return globalThis.__instanceImportPending
}

export function pruneExpiredInstanceImports(now = Date.now()): void {
  for (const [token, entry] of getPendingInstanceImports()) {
    if (entry.expiresAt < now) {
      getPendingInstanceImports().delete(token)
    }
  }
}
