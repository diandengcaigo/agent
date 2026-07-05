'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { RunReview } from '@/components/paac/run-review'
import type { RunMetadata } from '@/components/paac/run-console'
import { Loader2 } from 'lucide-react'

export default function RunReviewPage() {
  const params = useParams()
  const projectId = params.projectId as string
  const runId = params.runId as string
  const [run, setRun] = useState<RunMetadata | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const res = await fetch(`/api/runs/${runId}`)
        if (!res.ok) throw new Error(`Failed to fetch run: ${res.status}`)
        const data: RunMetadata = await res.json()
        if (!cancelled) setRun(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [runId])

  if (loading) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-xs text-destructive">
          Failed to load run: {error}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <RunReview runId={runId} projectId={projectId} run={run ?? undefined} />
    </div>
  )
}
