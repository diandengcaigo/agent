'use client'

import { Clock } from 'lucide-react'

import type { ArtifactRow } from '@/db/schema'
import { cn } from '@/lib/utils'

// ─── VersionSelect ─────────────────────────────────────
export function VersionSelect({
  versions,
  value,
  onChange,
}: {
  versions: ArtifactRow[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="max-w-36 rounded border bg-background px-2 py-1 text-xs"
    >
      {versions.map((version) => (
        <option key={version.id} value={version.id}>
          v{version.version} · {version.title}
        </option>
      ))}
    </select>
  )
}

// ─── VersionTimeline ──────────────────────────────────
export function VersionTimeline({
  versions,
  currentId,
  loading,
  onSwitchVersion,
}: {
  versions: ArtifactRow[]
  currentId: string
  loading: boolean
  onSwitchVersion: (id: string) => void
}) {
  if (!versions || versions.length === 0) return null

  return (
    <div className="shrink-0 border-b bg-muted/20 px-3 py-2">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
        版本历史
      </div>
      <div className="flex flex-wrap gap-1">
        {versions.map((v) => {
          const isCurrent = v.id === currentId
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => onSwitchVersion(v.id)}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition',
                isCurrent
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-transparent hover:border-foreground/20 hover:bg-accent',
              )}
              title={`v${v.version} · ${new Date(v.createdAt).toLocaleString('zh-CN')}`}
            >
              <span className="font-mono">v{v.version}</span>
              <span className="text-muted-foreground">·</span>
              <Clock className="size-2.5" />
              <span className="font-mono text-[10px] text-muted-foreground">
                {new Date(v.createdAt).toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </button>
          )
        })}
      </div>
      {loading && (
        <div className="mt-1 text-[10px] text-muted-foreground">加载中…</div>
      )}
    </div>
  )
}
