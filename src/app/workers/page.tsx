'use client'

import { Heart, Loader2, RefreshCw, Server } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface Worker {
  id: string
  name: string
  kind: 'agent' | 'runner' | 'orchestrator' | 'tool'
  status: 'active' | 'idle' | 'offline' | 'error'
  cpu: number
  memory: number
  capabilities: string[]
  currentTask: string | null
  lastHeartbeat: number
  version: string
}

/* ------------------------------------------------------------------ */
/*  Demo data                                                          */
/* ------------------------------------------------------------------ */

const DEMO_WORKERS: Worker[] = [
  { id: 'w-1', name: 'plutus-agent', kind: 'agent', status: 'active', cpu: 34, memory: 62, capabilities: ['code', 'review', 'debug'], currentTask: 'PR #142 review', lastHeartbeat: Date.now() - 5_000, version: '0.8.3' },
  { id: 'w-2', name: 'runner-alpha', kind: 'runner', status: 'active', cpu: 78, memory: 45, capabilities: ['test', 'build', 'lint'], currentTask: 'pipeline #8901', lastHeartbeat: Date.now() - 2_000, version: '0.8.3' },
  { id: 'w-3', name: 'orchestrator-1', kind: 'orchestrator', status: 'idle', cpu: 12, memory: 28, capabilities: ['dispatch', 'plan', 'monitor'], currentTask: null, lastHeartbeat: Date.now() - 60_000, version: '0.8.3' },
  { id: 'w-4', name: 'tool-executor', kind: 'tool', status: 'active', cpu: 55, memory: 71, capabilities: ['bash', 'fs', 'network'], currentTask: 'file migration batch', lastHeartbeat: Date.now() - 10_000, version: '0.8.2' },
  { id: 'w-5', name: 'agent-socrates', kind: 'agent', status: 'offline', cpu: 0, memory: 0, capabilities: ['code', 'design', 'docs'], currentTask: null, lastHeartbeat: Date.now() - 3_600_000, version: '0.8.1' },
  { id: 'w-6', name: 'runner-beta', kind: 'runner', status: 'error', cpu: 92, memory: 88, capabilities: ['test', 'benchmark'], currentTask: 'benchmark suite (stuck)', lastHeartbeat: Date.now() - 120_000, version: '0.8.3' },
]

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function WorkersPage() {
  const [workers, setWorkers] = useState<Worker[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [heartbeatBusy, setHeartbeatBusy] = useState<string | null>(null)

  async function loadWorkers() {
    setError(null)
    try {
      const res = await fetch('/api/workers').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      setWorkers((res as { workers: Worker[] }).workers ?? [])
    } catch {
      // Fallback demo
      setWorkers(DEMO_WORKERS)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadWorkers()
  }, [])

  async function handleHeartbeat(workerId: string) {
    setHeartbeatBusy(workerId)
    try {
      await fetch(`/api/workers/${encodeURIComponent(workerId)}/heartbeat`, { method: 'POST' })
      console.log(`[WorkersPage] Heartbeat sent for worker ${workerId}`)
    } catch (err) {
      console.warn(`[WorkersPage] Heartbeat failed for worker ${workerId}:`, err)
    } finally {
      setHeartbeatBusy(null)
    }
  }

  const counts = {
    active: workers.filter((w) => w.status === 'active').length,
    idle: workers.filter((w) => w.status === 'idle').length,
    offline: workers.filter((w) => w.status === 'offline' || w.status === 'error').length,
  }

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Header */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Server className="size-5 text-primary" />
                  Worker Console
                </CardTitle>
                <CardDescription className="mt-1">
                  Monitor and manage all worker agents — heartbeat, status, and task assignment.
                </CardDescription>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => void loadWorkers()} disabled={loading}>
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Refresh
                </Button>
                <Link href="/" className="shrink-0">
                  <Button variant="ghost" size="sm">
                    Back to AgentHub
                  </Button>
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">{workers.length} workers</Badge>
              <Badge variant="outline" className="border-green-500/30 text-green-600 dark:text-green-400">
                {counts.active} active
              </Badge>
              <Badge variant="outline" className="border-zinc-500/30 text-zinc-600 dark:text-zinc-400">
                {counts.idle} idle
              </Badge>
              <Badge variant="outline" className="border-red-500/30 text-red-600 dark:text-red-400">
                {counts.offline} offline
              </Badge>
            </div>
          </CardHeader>
        </Card>

        {error && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50/50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
            {error}
          </div>
        )}

        {/* Workers table */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <ScrollArea className="max-h-[600px]">
            {loading ? (
              <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Loading workers...
              </div>
            ) : workers.length === 0 ? (
              <div className="py-20 text-center text-sm text-muted-foreground">No workers registered.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <Th>Worker</Th>
                    <Th>Kind</Th>
                    <Th>Status</Th>
                    <Th>CPU</Th>
                    <Th>Memory</Th>
                    <Th>Capabilities</Th>
                    <Th>Current Task</Th>
                    <Th className="text-right">Heartbeat</Th>
                  </tr>
                </thead>
                <tbody>
                  {workers.map((worker) => (
                    <tr
                      key={worker.id}
                      className={cn(
                        'border-b border-border/30 transition-colors hover:bg-muted/20',
                        worker.status === 'offline' && 'opacity-60',
                      )}
                    >
                      <Td>
                        <div className="flex items-center gap-2">
                          <Server className="size-3.5 text-muted-foreground" />
                          <span className="font-medium">{worker.name}</span>
                          <span className="text-[10px] text-muted-foreground">v{worker.version}</span>
                        </div>
                      </Td>
                      <Td>
                        <Badge variant="outline" className="text-[10px]">{worker.kind}</Badge>
                      </Td>
                      <Td>
                        <StatusBadge status={worker.status} />
                      </Td>
                      <Td>
                        <Meter value={worker.cpu} unit="%" high={80} />
                      </Td>
                      <Td>
                        <Meter value={worker.memory} unit="%" high={80} />
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          {worker.capabilities.map((cap) => (
                            <span key={cap} className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {cap}
                            </span>
                          ))}
                        </div>
                      </Td>
                      <Td>
                        <span className={cn('text-xs', worker.currentTask ? 'text-foreground' : 'text-muted-foreground')}>
                          {worker.currentTask ?? '—'}
                        </span>
                      </Td>
                      <Td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[10px] text-muted-foreground">
                            {formatRelativeTime(worker.lastHeartbeat)}
                          </span>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            title="Send heartbeat"
                            disabled={heartbeatBusy === worker.id}
                            onClick={() => void handleHeartbeat(worker.id)}
                          >
                            {heartbeatBusy === worker.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Heart className="size-3" />
                            )}
                          </Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </ScrollArea>
        </Card>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn('px-4 py-3 font-normal', className)}>{children}</th>
}

function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cn('px-4 py-3', className)}>{children}</td>
}

function StatusBadge({ status }: { status: Worker['status'] }) {
  const config: Record<Worker['status'], { label: string; dot: string }> = {
    active: { label: 'Active', dot: 'bg-green-500' },
    idle: { label: 'Idle', dot: 'bg-zinc-400' },
    offline: { label: 'Offline', dot: 'bg-red-400' },
    error: { label: 'Error', dot: 'bg-red-500' },
  }
  const { label, dot } = config[status]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className={cn('size-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}

function Meter({ value, unit, high }: { value: number; unit: string; high: number }) {
  const color = value >= high ? 'bg-red-500' : value >= high * 0.75 ? 'bg-amber-500' : 'bg-green-500'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {value}{unit}
      </span>
    </div>
  )
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}
