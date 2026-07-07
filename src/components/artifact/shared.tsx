'use client'

import { ChevronRight, FileCode, FileText, FolderGit2, GitCompare, Image as ImageIcon, Layers, Presentation, RotateCcw, Save } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { artifactPreviewPath } from '@/lib/artifact-preview'

// ─── EditFooter ───────────────────────────────────────
export function EditFooter({
  dirty,
  saving,
  error,
  onSave,
  onReset,
}: {
  dirty: boolean
  saving: boolean
  error: string | null
  onSave: () => void
  onReset: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-t px-3 py-2">
      <Button size="sm" disabled={!dirty || saving} onClick={onSave}>
        <Save className="size-3.5" />
        {saving ? '提交中…' : '提交为新版本'}
      </Button>
      <Button size="sm" variant="ghost" disabled={!dirty || saving} onClick={onReset}>
        <RotateCcw className="size-3.5" />
        重置
      </Button>
      {error ? (
        <span className="truncate text-xs text-red-600 dark:text-red-400">{error}</span>
      ) : (
        <span className="text-xs text-muted-foreground">
          {dirty ? '已修改 · 提交将创建新版本' : '编辑后提交为新版本'}
        </span>
      )}
    </div>
  )
}

// ─── ViewTab ──────────────────────────────────────────
export function ViewTab({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs transition',
        active
          ? 'border-primary text-foreground'
          : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

// ─── Empty ────────────────────────────────────────────
export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">
      <div className="flex flex-col items-center gap-2">
        <ChevronRight className="size-5" />
        <div>{children}</div>
      </div>
    </div>
  )
}

// ─── TypeIcon ─────────────────────────────────────────
export function TypeIcon({ type }: { type: string }) {
  if (type === 'image') return <ImageIcon className="size-4 text-muted-foreground" />
  if (type === 'document') return <FileText className="size-4 text-muted-foreground" />
  if (type === 'code_file') return <FileCode className="size-4 text-muted-foreground" />
  if (type === 'diff') return <GitCompare className="size-4 text-muted-foreground" />
  if (type === 'ppt') return <Presentation className="size-4 text-muted-foreground" />
  if (type === 'project') return <FolderGit2 className="size-4 text-muted-foreground" />
  return <Layers className="size-4 text-muted-foreground" />
}

// ─── formatBytes ──────────────────────────────────────
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex += 1
  }
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`
}

// ─── openPreviewInNewTab ──────────────────────────────
export function openPreviewInNewTab(artifactId: string): void {
  window.open(artifactPreviewPath(artifactId), '_blank', 'noopener,noreferrer')
}

// ─── copyPreviewUrl ───────────────────────────────────
export function copyPreviewUrl(artifactId: string): void {
  const url = new URL(artifactPreviewPath(artifactId), window.location.origin).toString()
  navigator.clipboard?.writeText(url).catch(() => {})
}
