'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Check, Copy, Download, ExternalLink, Loader2, RefreshCw, RotateCcw, Save } from 'lucide-react'

import { Markdown } from '@/components/markdown'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { workspaceReadFile, workspaceWriteFile } from '@/lib/api'
import { highlightToHtml, normalizeLang } from '@/lib/highlighter'
import { cn } from '@/lib/utils'
import type { ArtifactContent } from '@/shared/types'
import { EditFooter, formatBytes, Empty, TypeIcon } from './shared'

// 编辑器仅在用户点「编辑」时懒加载
import dynamic from 'next/dynamic'
const ArtifactCodeEditor = dynamic(() => import('@/components/artifact-code-editor'), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center p-4 text-xs text-muted-foreground">
      编辑器加载中…
    </div>
  ),
})

type SaveVersionFn = (rawContent: unknown, title?: string) => Promise<void>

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
