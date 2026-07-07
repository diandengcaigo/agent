'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Eye, FileCode, Pencil } from 'lucide-react'

import { artifactPreviewPath } from '@/lib/artifact-preview'
import { highlightToHtml, normalizeLang } from '@/lib/highlighter'
import { cn } from '@/lib/utils'
import type { ArtifactContent } from '@/shared/types'
import { EditFooter, ViewTab } from './shared'

// 编辑器仅在用户点「编辑」时懒加载（重型 client 库；CodeMirror 无 worker、离线 OK）
const ArtifactCodeEditor = dynamic(() => import('@/components/artifact-code-editor'), {
  ssr: false,
  loading: () => (
    <div className="flex size-full items-center justify-center p-4 text-xs text-muted-foreground">
      编辑器加载中…
    </div>
  ),
})

type SaveVersionFn = (rawContent: unknown, title?: string) => Promise<void>

// ─── WebAppView: iframe + 源码 + 编辑 ─────────────────
export function WebAppView({
  artifactId,
  content,
  onSaveVersion,
}: {
  artifactId: string
  content: Extract<ArtifactContent, { type: 'web_app' }>
  onSaveVersion: SaveVersionFn
}) {
  const [view, setView] = useState<'render' | 'source' | 'edit'>('render')
  const [activeFile, setActiveFile] = useState<string>(content.entry)
  const [draftFiles, setDraftFiles] = useState<Record<string, string>>(content.files)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fileNames = Object.keys(content.files)

  // 切版本/产物（content 每行是新对象）时重置编辑态
  useEffect(() => {
    setDraftFiles(content.files)
    setActiveFile(content.entry)
    setView('render')
    setSaving(false)
    setError(null)
  }, [content])

  const dirty = useMemo(
    () => JSON.stringify(draftFiles) !== JSON.stringify(content.files),
    [draftFiles, content.files],
  )

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      await onSaveVersion({ files: draftFiles, entry: content.entry })
    } catch (e) {
      setError(e instanceof Error ? e.message : '提交失败')
      setSaving(false)
    }
  }

  const showFilePicker = view !== 'render' && fileNames.length > 1

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b px-2">
        <div className="flex">
          <ViewTab active={view === 'render'} onClick={() => setView('render')}>
            <Eye className="size-3.5" />
            预览
          </ViewTab>
          <ViewTab active={view === 'source'} onClick={() => setView('source')}>
            <FileCode className="size-3.5" />
            源码
          </ViewTab>
          <ViewTab active={view === 'edit'} onClick={() => setView('edit')}>
            <Pencil className="size-3.5" />
            编辑
          </ViewTab>
        </div>
        {showFilePicker && (
          <select
            value={activeFile}
            onChange={(e) => setActiveFile(e.target.value)}
            className="rounded border bg-background px-2 py-0.5 text-xs"
          >
            {fileNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="min-h-0 flex-1">
        {view === 'render' && (
          <iframe
            key={artifactId}
            src={artifactPreviewPath(artifactId)}
            sandbox="allow-scripts"
            className="size-full border-0 bg-white"
            title="Artifact preview"
          />
        )}
        {view === 'source' && <SourceView code={draftFiles[activeFile] ?? ''} filename={activeFile} />}
        {view === 'edit' && (
          <ArtifactCodeEditor
            value={draftFiles[activeFile] ?? ''}
            onChange={(next) => setDraftFiles((d) => ({ ...d, [activeFile]: next }))}
            filename={activeFile}
            type="web_app"
          />
        )}
      </div>

      {view === 'edit' && (
        <EditFooter
          dirty={dirty}
          saving={saving}
          error={error}
          onSave={save}
          onReset={() => {
            setDraftFiles(content.files)
            setActiveFile(content.entry)
            setError(null)
          }}
        />
      )}
    </div>
  )
}

// ─── SourceView: shiki 高亮 ──────────────────────────
export function SourceView({ code, filename }: { code: string; filename: string }) {
  const [html, setHtml] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const lang = normalizeLang(filename.split('.').pop())
    highlightToHtml(code, lang).then((out) => {
      if (!cancelled) setHtml(out)
    })
    return () => {
      cancelled = true
    }
  }, [code, filename])

  return (
    <div className="size-full overflow-auto p-4 text-sm">
      {html ? (
        <div
          className="[&_pre]:!bg-transparent [&_pre]:!p-0"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre className="text-muted-foreground"><code>{code}</code></pre>
      )}
    </div>
  )
}
