'use client'

import { useMemo } from 'react'
import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued'
import { GitCompare } from 'lucide-react'
import { useTheme } from 'next-themes'

import { buildDiffStyles } from '@/components/diff-viewer-styles'
import type { ArtifactRow } from '@/db/schema'
import { buildArtifactVersionDiff } from '@/shared/artifact-version-diff'
import type { ArtifactContent, DiffHunk } from '@/shared/types'
import { cn } from '@/lib/utils'
import { VersionSelect } from './version-timeline'
import { Empty } from './shared'

// ─── VersionCompareView ────────────────────────────────
export function VersionCompareView({
  versions,
  baseId,
  targetId,
  onBaseChange,
  onTargetChange,
}: {
  versions: ArtifactRow[]
  baseId: string
  targetId: string
  onBaseChange: (id: string) => void
  onTargetChange: (id: string) => void
}) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const diffStyles = useMemo(() => buildDiffStyles(isDark), [isDark])
  const base = versions.find((v) => v.id === baseId) ?? versions[0]
  const target = versions.find((v) => v.id === targetId) ?? versions[versions.length - 1]
  const diff = useMemo(() => {
    if (!base || !target) return null
    return buildArtifactVersionDiff(base.content as ArtifactContent, target.content as ArtifactContent)
  }, [base, target])

  if (!base || !target || !diff) {
    return <Empty>无法加载版本对比</Empty>
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-muted/20 px-3 py-2 text-xs">
        <GitCompare className="size-3.5 shrink-0 text-muted-foreground" />
        <label className="flex min-w-0 items-center gap-1">
          <span className="shrink-0 text-muted-foreground">基准</span>
          <VersionSelect versions={versions} value={base.id} onChange={onBaseChange} />
        </label>
        <span className="shrink-0 text-muted-foreground">→</span>
        <label className="flex min-w-0 items-center gap-1">
          <span className="shrink-0 text-muted-foreground">目标</span>
          <VersionSelect versions={versions} value={target.id} onChange={onTargetChange} />
        </label>
      </div>

      {diff.status === 'unsupported' ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">
          {diff.reason}
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto bg-background pending-diff-body">
          {diff.sections.map((section) => (
            <section key={section.key} className="border-b last:border-b-0">
              <div className="flex items-center justify-between gap-3 border-b bg-muted/20 px-4 py-2 text-xs">
                <code className="min-w-0 truncate font-mono">{section.title}</code>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  v{base.version} → v{target.version}
                </span>
              </div>
              <ReactDiffViewer
                oldValue={section.oldText}
                newValue={section.newText}
                splitView={true}
                useDarkTheme={isDark}
                compareMethod={DiffMethod.WORDS_WITH_SPACE}
                leftTitle={`v${base.version}`}
                rightTitle={`v${target.version}`}
                styles={diffStyles}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── DiffArtifactView ──────────────────────────────────
export function DiffArtifactView({ content }: { content: Extract<ArtifactContent, { type: 'diff' }> }) {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const diffStyles = useMemo(() => buildDiffStyles(isDark), [isDark])
  const pair = useMemo(() => diffHunksToTextPair(content.hunks), [content.hunks])

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 border-b bg-muted/20 px-4 py-2 text-xs">
        <GitCompare className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
          历史 diff · 只读
        </span>
        <span className="text-muted-foreground">目标产物</span>
        <code className="min-w-0 flex-1 truncate font-mono">{content.targetArtifactId}</code>
        <span
          className={cn(
            'rounded border px-1.5 py-0.5 text-[10px]',
            content.applied
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
          )}
        >
          {content.applied ? '已应用' : '未应用'}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-background pending-diff-body">
        <ReactDiffViewer
          oldValue={pair.oldText}
          newValue={pair.newText}
          splitView={true}
          useDarkTheme={isDark}
          compareMethod={DiffMethod.WORDS_WITH_SPACE}
          leftTitle="修改前"
          rightTitle="修改后"
          styles={diffStyles}
        />
      </div>
    </div>
  )
}

// ─── diffHunksToTextPair ───────────────────────────────
export function diffHunksToTextPair(hunks: DiffHunk[]): { oldText: string; newText: string } {
  const oldLines: string[] = []
  const newLines: string[] = []

  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.startsWith('\\ No newline') || isUnifiedDiffMetadataLine(line)) continue
      if (line.startsWith('+')) {
        newLines.push(line.slice(1))
      } else if (line.startsWith('-')) {
        oldLines.push(line.slice(1))
      } else if (line.startsWith(' ')) {
        const text = line.slice(1)
        oldLines.push(text)
        newLines.push(text)
      } else {
        oldLines.push(line)
        newLines.push(line)
      }
    }
  }

  return { oldText: oldLines.join('\n'), newText: newLines.join('\n') }
}

function isUnifiedDiffMetadataLine(line: string): boolean {
  return /^@@\s+-\d+(?:,\d+)?\s+\+\d+(?:,\d+)?\s+@@/.test(line)
}
