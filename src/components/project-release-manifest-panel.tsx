'use client'

import { Loader2, PackagePlus } from 'lucide-react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectReleaseManifestRow } from '@/db/schema'

export function ProjectReleaseManifestPanel({
  projectId,
  manifests,
}: {
  projectId: string
  manifests: ProjectReleaseManifestRow[]
}) {
  const router = useRouter()
  const [title, setTitle] = useState('release manifest')
  const [summary, setSummary] = useState('')
  const [createdBy, setCreatedBy] = useState('local-user')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function createManifest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/artifacts/release-manifests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim() || null,
          createdBy: createdBy.trim(),
        }),
      })
      const body = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(body.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PackagePlus className="size-4 text-primary" />
            Release manifest
          </CardTitle>
          <CardDescription>冻结当前项目产物版本快照，后续可以和新版本做对照。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={(event) => void createManifest(event)}>
            <label className="grid gap-1 text-sm font-medium">
              Title
              <Input value={title} onChange={(event) => setTitle(event.currentTarget.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Summary
              <Textarea value={summary} onChange={(event) => setSummary(event.currentTarget.value)} className="min-h-24" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Created by
              <Input value={createdBy} onChange={(event) => setCreatedBy(event.currentTarget.value)} />
            </label>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              Create manifest
            </Button>
            {error ? <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div> : null}
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle>Manifest history</CardTitle>
          <CardDescription>历史清单保留快照和创建人，刷新后仍可追踪。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {manifests.length === 0 ? (
            <div className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No release manifest yet.
            </div>
          ) : (
            manifests.map((manifest) => {
              const snapshot = manifest.snapshot as {
                artifacts?: Array<{ id: string; title: string; version: number }>
                provenance?: Array<{ artifactId: string; sourceKind: string }>
              }
              return (
                <div key={manifest.id} className="rounded-2xl border bg-background p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium">{manifest.title}</h3>
                    <Badge variant="secondary">{snapshot.artifacts?.length ?? 0} artifacts</Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    by {manifest.createdBy} · {formatTime(manifest.createdAt)}
                  </div>
                  {manifest.summary ? <div className="mt-2 text-sm text-muted-foreground">{manifest.summary}</div> : null}
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(snapshot.artifacts ?? []).slice(0, 4).map((artifact) => (
                      <div key={artifact.id} className="rounded-xl border px-3 py-2 text-xs">
                        <div className="font-medium">{artifact.title}</div>
                        <div className="text-muted-foreground">v{artifact.version}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function formatTime(value: number): string {
  return new Date(value).toLocaleString()
}
