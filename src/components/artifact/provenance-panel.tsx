'use client'

import { TypeIcon } from './shared'

// ─── ProvenancePanel: 来源/溯源元信息面板 ────────────
export function ProvenancePanel({
  type,
  version,
  title,
  totalVersions,
}: {
  type: string
  version: number
  title: string
  totalVersions: number
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <TypeIcon type={type} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium" title={title}>
          {title}
        </div>
        <div className="text-xs text-muted-foreground">
          {type} · v{version}
          {totalVersions > 1 && ` / ${totalVersions}`}
        </div>
      </div>
    </div>
  )
}
