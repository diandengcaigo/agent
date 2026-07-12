'use client'

import { AlertCircle, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import { cn } from '@/lib/utils'

export function PortfolioDiagram({
  source,
  className,
}: {
  source: string
  className?: string
}) {
  const [svg, setSvg] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
          theme: 'dark',
        })
        const renderId = `agenthub-v8-portfolio-${Date.now()}-${Math.random().toString(36).slice(2)}`
        const result = await mermaid.render(renderId, source)
        if (!cancelled) setSvg(result.svg)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err))
        }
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
      <div className={cn('flex min-h-[22rem] items-center justify-center gap-2 text-sm text-slate-300', className)}>
        <Loader2 className="size-4 animate-spin" />
        Rendering portfolio graph…
      </div>
    )
  }

  if (error) {
    return (
      <div className={cn('flex min-h-[22rem] items-center justify-center p-6 text-center', className)}>
        <div className="max-w-xl">
          <AlertCircle className="mx-auto size-6 text-rose-300" />
          <div className="mt-3 text-sm font-medium text-white">Portfolio graph failed to render</div>
          <pre className="mt-3 overflow-auto rounded-2xl border border-white/10 bg-black/30 p-4 text-left font-mono text-xs text-slate-300">
            {error}
          </pre>
        </div>
      </div>
    )
  }

  return (
    <div className={cn('overflow-auto rounded-[1.5rem] border border-white/10 bg-[#08131d] p-4', className)}>
      <div className="[&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-none" dangerouslySetInnerHTML={{ __html: svg }} />
    </div>
  )
}
