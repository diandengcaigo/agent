'use client'

import {
  CheckCircle2,
  FileCode,
  Minus,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'retry' | 'retry_requested'

export interface ChangedFile {
  path: string
  additions: number
  deletions: number
  status: 'added' | 'modified' | 'deleted' | 'renamed'
  diff?: string
}

export interface ReviewData {
  id: string
  runId: string
  status: ReviewStatus
  files: ChangedFile[]
  diffSummary?: string
  feedback?: string
  createdAt?: string
}

export interface GitDiffReviewPanelProps {
  /** runId to fetch review data from the API */
  runId: string
  taskId?: string
  projectId?: string
  className?: string
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function GitDiffReviewPanel({
  runId,
  taskId,
  projectId,
  className,
}: GitDiffReviewPanelProps) {
  void taskId
  void projectId
  const [review, setReview] = useState<ReviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)

  /* Fetch review data on mount */
  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setFetchError(null)
        const res = await fetch(`/api/reviews?runId=${runId}`)
        if (!res.ok) throw new Error(`Failed to fetch reviews: ${res.status}`)
        const data = await res.json()
        if (cancelled) return

        if (data.reviews?.length > 0) {
          setReview(data.reviews[0] as ReviewData)
        } else {
          // If no reviews exist yet, still keep the component ready
          setReview(null)
        }
      } catch (err) {
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => { cancelled = true }
  }, [runId])

  /* ---- API actions ---- */

  async function handleApprove() {
    if (!review) return
    setBusy('approve')
    setError(null)
    try {
      const res = await fetch(`/api/reviews/${review.id}/approve`, { method: 'POST' })
      if (!res.ok) throw new Error(`Approve failed: ${res.status}`)
      setReview((prev) => (prev ? { ...prev, status: 'approved' as ReviewStatus } : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function handleReject() {
    if (!review) return
    setBusy('reject')
    setError(null)
    try {
      const res = await fetch(`/api/reviews/${review.id}/reject`, { method: 'POST' })
      if (!res.ok) throw new Error(`Reject failed: ${res.status}`)
      setReview((prev) => (prev ? { ...prev, status: 'rejected' as ReviewStatus } : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function handleRetry() {
    if (!review) return
    setBusy('retry')
    setError(null)
    try {
      const res = await fetch(`/api/reviews/${review.id}/retry`, { method: 'POST' })
      if (!res.ok) throw new Error(`Retry failed: ${res.status}`)
      setReview((prev) => (prev ? { ...prev, status: 'retry_requested' as ReviewStatus } : prev))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  /* ---- Derive effective values ---- */

  const files: ChangedFile[] = review?.files ?? []
  const status: ReviewStatus = review?.status ?? 'pending'
  const totalAdditions = files.reduce((acc, f) => acc + f.additions, 0)
  const totalDeletions = files.reduce((acc, f) => acc + f.deletions, 0)

  /* ---- Loading / Error / Empty states ---- */

  if (loading) {
    return (
      <Card className={cn('border-border/70 bg-card/95 shadow-sm', className)}>
        <CardContent className="flex items-center justify-center py-12">
          <RefreshCw className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (fetchError) {
    return (
      <Card className={cn('border-border/70 bg-card/95 shadow-sm', className)}>
        <CardContent className="py-6">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            Failed to load review: {fetchError}
          </div>
        </CardContent>
      </Card>
    )
  }

  /* ---- Normal render ---- */

  return (
    <Card className={cn('border-border/70 bg-card/95 shadow-sm', className)}>
      <CardHeader className="gap-2 pb-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <FileCode className="size-4 text-muted-foreground" />
              Code Review
              <ReviewStatusBadge status={status} />
            </CardTitle>
            <CardDescription className="mt-1 text-xs">
              {files.length} file{files.length !== 1 ? 's' : ''} changed
              {totalAdditions > 0 && (
                <span className="ml-2 text-green-600 dark:text-green-400">
                  <Plus className="mr-0.5 inline size-3" />
                  {totalAdditions}
                </span>
              )}
              {totalDeletions > 0 && (
                <span className="ml-1 text-red-600 dark:text-red-400">
                  <Minus className="mr-0.5 inline size-3" />
                  {totalDeletions}
                </span>
              )}
            </CardDescription>
          </div>
          <span className="text-[10px] text-muted-foreground">
            Run {runId.slice(0, 8)}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Changed files list */}
        <div className="rounded-xl border bg-background/80">
          <ScrollArea className="max-h-[220px]">
            {files.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">No file changes.</div>
            ) : (
              <div className="divide-y divide-border/40">
                {files.map((file) => (
                  <button
                    key={file.path}
                    type="button"
                    className={cn(
                      'flex w-full items-center gap-3 px-4 py-2 text-left text-xs transition-colors hover:bg-muted/20',
                      selectedFile === file.path && 'bg-muted/30',
                    )}
                    onClick={() => setSelectedFile(selectedFile === file.path ? null : file.path)}
                  >
                    <FileStatusIcon status={file.status} />
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{file.path}</span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">
                      {file.additions > 0 && (
                        <span className="text-green-600 dark:text-green-400">+{file.additions}</span>
                      )}
                      {file.deletions > 0 && (
                        <span className="text-red-600 dark:text-red-400">-{file.deletions}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Selected file diff preview */}
        {selectedFile && (() => {
          const file = files.find((f) => f.path === selectedFile)
          if (!file?.diff) return null
          return (
            <div className="rounded-xl border bg-muted/20">
              <div className="border-b border-border/40 px-3 py-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                Diff — {file.path}
              </div>
              <ScrollArea className="max-h-[300px]">
                <pre className="whitespace-pre-wrap break-all p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                  {file.diff}
                </pre>
              </ScrollArea>
            </div>
          )
        })()}

        {/* Diff summary text area */}
        {review?.diffSummary && (
          <div className="rounded-xl border bg-muted/20 px-3 py-2">
            <div className="mb-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              Summary
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{review.diffSummary}</p>
          </div>
        )}

        {/* Review comment / reason */}
        <div>
          <label className="mb-1 block text-xs font-medium text-muted-foreground">
            Review comment / reason
          </label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            placeholder="Add a review comment..."
            className="min-h-[60px] text-xs"
            disabled={status === 'approved' || status === 'rejected'}
          />
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="default"
            disabled={busy !== null || status === 'approved' || status === 'rejected' || !review}
            onClick={() => void handleApprove()}
            className="bg-green-600 hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600"
          >
            {busy === 'approve' ? <RefreshCw className="mr-1 size-3 animate-spin" /> : <CheckCircle2 className="mr-1 size-3.5" />}
            Approve
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy !== null || status === 'approved' || status === 'rejected' || !review}
            onClick={() => void handleReject()}
            className="border-red-500/40 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <XCircle className="mr-1 size-3.5" />
            Reject
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy !== null || status === 'approved' || status === 'rejected' || !review}
            onClick={() => void handleRetry()}
            className="border-amber-500/40 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30"
          >
            <RefreshCw className="mr-1 size-3.5" />
            Request Retry
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const config: Record<ReviewStatus, { label: string; className: string }> = {
    pending: { label: 'Pending', className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' },
    approved: { label: 'Approved', className: 'bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/30' },
    rejected: { label: 'Rejected', className: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30' },
    retry: { label: 'Retry', className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
    retry_requested: { label: 'Retry Requested', className: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30' },
  }
  const { label, className } = config[status]
  return <Badge variant="outline" className={className}>{label}</Badge>
}

function FileStatusIcon({ status }: { status: ChangedFile['status'] }) {
  const config: Record<ChangedFile['status'], { icon: string; color: string }> = {
    added: { icon: '+', color: 'text-green-500' },
    modified: { icon: '~', color: 'text-amber-500' },
    deleted: { icon: '-', color: 'text-red-500' },
    renamed: { icon: '→', color: 'text-blue-500' },
  }
  const { icon, color } = config[status]
  return <span className={cn('w-4 text-center text-xs font-bold', color)}>{icon}</span>
}
