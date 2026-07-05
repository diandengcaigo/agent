'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import {
  ArrowLeft,
  Cpu,
  HardDrive,
  Heart,
  Loader2,
  Radio,
  RefreshCw,
  Server,
  Wifi,
  WifiOff,
} from 'lucide-react'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface WorkerDetail {
  id: string
  name: string
  kind: string
  status: string
  capabilities: string[]
  cpuPercent?: number
  memoryUsedMb?: number
  memoryTotalMb?: number
  currentTaskId?: string
  lastHeartbeatAt?: number
  createdAt: number
  updatedAt: number
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function WorkerDetailPage() {
  const params = useParams()
  const workerId = params.workerId as string
  const [worker, setWorker] = useState<WorkerDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [heartbeatBusy, setHeartbeatBusy] = useState(false)

  async function loadWorker() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/workers/${encodeURIComponent(workerId)}`)
      if (!res.ok) {
        const body = await res.json().catch(() => null)
        throw new Error((body as { error?: string })?.error ?? `HTTP ${res.status}`)
      }
      const body = (await res.json()) as { worker: WorkerDetail }
      setWorker(body.worker)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load worker')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWorker()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerId])

  async function handleHeartbeat() {
    setHeartbeatBusy(true)
    try {
      const res = await fetch(`/api/workers/${encodeURIComponent(workerId)}/heartbeat`, { method: 'POST' })
      if (res.ok) {
        const body = (await res.json()) as { worker: WorkerDetail }
        setWorker(body.worker)
      }
    } catch {
      console.warn('[WorkerDetail] Heartbeat request failed')
    } finally {
      setHeartbeatBusy(false)
    }
  }

  /* ---- loading state ---- */
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-background via-muted/5 to-background">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading worker...
        </div>
      </main>
    )
  }

  /* ---- error state ---- */
  if (error || !worker) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-background via-muted/5 to-background">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardContent className="flex flex-col items-center gap-4 py-16">
              <Server className="size-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">{error ?? 'Worker not found'}</p>
              <Link href="/workers">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="mr-1.5 size-3.5" />
                  Back to Workers
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </main>
    )
  }

  /* ---- derived data ---- */
  const isOnline = worker.status !== 'offline' && worker.status !== 'error'
  const memPercent =
    worker.memoryTotalMb && worker.memoryTotalMb > 0
      ? Math.round(((worker.memoryUsedMb ?? 0) / worker.memoryTotalMb) * 100)
      : null

  const statusConfig: Record<string, { label: string; dot: string }> = {
    active: { label: 'Active', dot: 'bg-green-500' },
    idle: { label: 'Idle', dot: 'bg-zinc-400' },
    online: { label: 'Online', dot: 'bg-green-500' },
    busy: { label: 'Busy', dot: 'bg-amber-500' },
    standby: { label: 'Standby', dot: 'bg-zinc-400' },
    offline: { label: 'Offline', dot: 'bg-red-400' },
    error: { label: 'Error', dot: 'bg-red-500' },
    private: { label: 'Private', dot: 'bg-purple-400' },
  }

  const statusStyle = statusConfig[worker.status] ?? { label: worker.status, dot: 'bg-muted-foreground' }

  return (
    <main className="min-h-screen bg-gradient-to-b from-background via-muted/5 to-background">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-8 sm:px-6 lg:px-8">
        {/* Back button */}
        <div>
          <Link href="/workers">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-1.5 size-3.5" />
              Back to Workers
            </Button>
          </Link>
        </div>

        {/* Header card */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                  <Server className="size-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-xl">{worker.name}</CardTitle>
                  <CardDescription className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono text-[11px]">ID: {worker.id}</span>
                    <span className="text-muted-foreground/40">|</span>
                    <span className="text-[11px]">{worker.kind}</span>
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={heartbeatBusy}
                  onClick={() => void handleHeartbeat()}
                >
                  {heartbeatBusy ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <Heart className="mr-1.5 size-3.5" />
                  )}
                  Heartbeat
                </Button>
                <Button variant="outline" size="sm" onClick={() => void loadWorker()}>
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Refresh
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Status & Connectivity */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Radio className="size-4 text-muted-foreground" />
                Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className={cn('size-2.5 rounded-full', statusStyle.dot)} />
                <span className="text-lg font-semibold">{statusStyle.label}</span>
              </div>
              {worker.lastHeartbeatAt && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Last heartbeat: {formatTimestamp(worker.lastHeartbeatAt)}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                {isOnline ? (
                  <Wifi className="size-4 text-green-500" />
                ) : (
                  <WifiOff className="size-4 text-red-400" />
                )}
                Connectivity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
                    isOnline
                      ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400'
                      : 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400',
                  )}
                >
                  <span className={cn('size-1.5 rounded-full', isOnline ? 'bg-green-500' : 'bg-red-400')} />
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              {worker.lastHeartbeatAt && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {formatRelativeTime(worker.lastHeartbeatAt)}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Resource usage */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Cpu className="size-4 text-muted-foreground" />
              Resource Usage
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* CPU */}
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">CPU</span>
                <span className="tabular-nums font-medium">{worker.cpuPercent ?? '—'}%</span>
              </div>
              <ResourceBar value={worker.cpuPercent ?? 0} high={80} />
            </div>

            {/* Memory */}
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Memory</span>
                <span className="tabular-nums font-medium">
                  {worker.memoryUsedMb ?? '—'}
                  {memPercent !== null && ` / ${worker.memoryTotalMb} MB`}
                  {memPercent !== null && ` (${memPercent}%)`}
                </span>
              </div>
              <ResourceBar value={memPercent ?? worker.memoryUsedMb ?? 0} high={80} />
            </div>
          </CardContent>
        </Card>

        {/* Current task */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <HardDrive className="size-4 text-muted-foreground" />
              Current Task
            </CardTitle>
          </CardHeader>
          <CardContent>
            {worker.currentTaskId ? (
              <div className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-amber-500" />
                <span className="text-sm font-medium">{worker.currentTaskId}</span>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No active task</p>
            )}
          </CardContent>
        </Card>

        {/* Capabilities */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              Capabilities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {worker.capabilities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No capabilities declared</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {worker.capabilities.map((cap) => (
                  <Badge key={cap} variant="secondary" className="text-[11px]">
                    {cap}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Metadata footer */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardContent className="py-4">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
              <span>
                Created: <span className="tabular-nums">{formatTimestamp(worker.createdAt)}</span>
              </span>
              <span>
                Updated: <span className="tabular-nums">{formatTimestamp(worker.updatedAt)}</span>
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ResourceBar({ value, high }: { value: number; high: number }) {
  const color = value >= high ? 'bg-red-500' : value >= high * 0.75 ? 'bg-amber-500' : 'bg-green-500'
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn('h-full rounded-full transition-all', color)}
        style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatTimestamp(ts: number): string {
  try {
    return new Date(ts).toLocaleString()
  } catch {
    return String(ts)
  }
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const secs = Math.floor(diff / 1000)
  if (secs < 60) return `Less than a minute ago`
  const mins = Math.floor(secs / 60)
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}
