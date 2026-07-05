'use client'

import { Loader2, AlertCircle } from 'lucide-react'
import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

export function ProjectTaskDagDiagram({ source }: { source: string }) {
  const [svg, setSvg] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setSvg('')

    const render = async () => {
      try {
        const { default: mermaid } = await import('mermaid')
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'default',
        })
        const renderId = `agenthub-task-dag-${Date.now()}-${Math.random().toString(36).slice(2)}`
        const result = await mermaid.render(renderId, source)
        if (!cancelled) setSvg(result.svg)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void render()
    return () => {
      cancelled = true
    }
  }, [source])

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Rendering task DAG...
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-[18px] border border-dashed border-border/70 bg-background/70 p-6 text-center">
        <AlertCircle className="size-6 text-red-500" />
        <div className="text-sm font-medium">Mermaid render failed</div>
        <pre className="max-w-full overflow-auto rounded-[14px] bg-muted px-3 py-2 text-left font-mono text-xs text-muted-foreground shadow-sm">
          {error}
        </pre>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[18px] border border-border/60 bg-background/80 p-3 shadow-sm',
        'min-h-[360px]',
      )}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
