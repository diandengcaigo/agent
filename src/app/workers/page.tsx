'use client'

import { Heart, Loader2, Plus, RefreshCw, Server } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface Worker {
  id: string
  name: string
  kind: 'local' | 'cloud_vm' | 'team_machine' | 'home_server'
  status: 'online' | 'busy' | 'standby' | 'offline' | 'private'
  cpuPercent: number | null
  memoryUsedMb: number | null
  memoryTotalMb: number | null
  capabilities: string[]
  currentTaskId: string | null
  lastHeartbeatAt: number | null
  endpoint: string | null
  version: string
}

interface Lease {
  id: string
  workerId: string
  taskId: string
  projectId: string
  status: 'active' | 'released' | 'expired' | 'failed'
  acquiredAt: number
  expiresAt: number | null
  releasedAt: number | null
  createdAt: number
}

interface WorkerSummary {
  total: number
  online: number
  busy: number
  standby: number
  offline: number
  private: number
  leases: number
}

/* ------------------------------------------------------------------ */
/*  Demo data                                                          */
/* ------------------------------------------------------------------ */

const DEMO_WORKERS: Worker[] = [
  { id: 'w-1', name: 'plutus-agent', kind: 'local', status: 'online', cpuPercent: 34, memoryUsedMb: 620, memoryTotalMb: 1024, capabilities: ['code', 'review', 'debug'], currentTaskId: 'PR #142 review', lastHeartbeatAt: Date.now() - 5_000, endpoint: 'http://localhost:3001', version: '0.8.3' },
  { id: 'w-2', name: 'runner-alpha', kind: 'cloud_vm', status: 'busy', cpuPercent: 78, memoryUsedMb: 450, memoryTotalMb: 1024, capabilities: ['test', 'build', 'lint'], currentTaskId: 'pipeline #8901', lastHeartbeatAt: Date.now() - 2_000, endpoint: null, version: '0.8.3' },
  { id: 'w-3', name: 'orchestrator-1', kind: 'team_machine', status: 'standby', cpuPercent: 12, memoryUsedMb: 280, memoryTotalMb: 1024, capabilities: ['dispatch', 'plan', 'monitor'], currentTaskId: null, lastHeartbeatAt: Date.now() - 60_000, endpoint: null, version: '0.8.3' },
  { id: 'w-4', name: 'tool-executor', kind: 'home_server', status: 'online', cpuPercent: 55, memoryUsedMb: 710, memoryTotalMb: 1024, capabilities: ['bash', 'fs', 'network'], currentTaskId: 'file migration batch', lastHeartbeatAt: Date.now() - 10_000, endpoint: 'http://192.168.1.50:3001', version: '0.8.2' },
  { id: 'w-5', name: 'agent-socrates', kind: 'local', status: 'offline', cpuPercent: 0, memoryUsedMb: 0, memoryTotalMb: 1024, capabilities: ['code', 'design', 'docs'], currentTaskId: null, lastHeartbeatAt: Date.now() - 3_600_000, endpoint: null, version: '0.8.1' },
  { id: 'w-6', name: 'runner-beta', kind: 'cloud_vm', status: 'private', cpuPercent: 92, memoryUsedMb: 880, memoryTotalMb: 1024, capabilities: ['test', 'benchmark'], currentTaskId: 'benchmark suite (stuck)', lastHeartbeatAt: Date.now() - 120_000, endpoint: null, version: '0.8.3' },
]

const DEMO_LEASES: Lease[] = [
  { id: 'wl-1', workerId: 'w-2', taskId: 'pipeline #8901', projectId: 'prj-1', status: 'active', acquiredAt: Date.now() - 300_000, expiresAt: Date.now() + 1_500_000, releasedAt: null, createdAt: Date.now() - 300_000 },
  { id: 'wl-2', workerId: 'w-4', taskId: 'file migration batch', projectId: 'prj-2', status: 'active', acquiredAt: Date.now() - 600_000, expiresAt: Date.now() + 1_200_000, releasedAt: null, createdAt: Date.now() - 600_000 },
]

const DEMO_SUMMARY: WorkerSummary = {
  total: 6,
  online: 2,
  busy: 1,
  standby: 1,
  offline: 1,
  private: 1,
  leases: 2,
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function WorkersPage() {
  // Data
  const [workers, setWorkers] = useState<Worker[]>([])
  const [leases, setLeases] = useState<Lease[]>([])
  const [summary, setSummary] = useState<WorkerSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [heartbeatBusy, setHeartbeatBusy] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState<string | null>(null)

  // Registration form
  const [regOpen, setRegOpen] = useState(false)
  const [regName, setRegName] = useState('')
  const [regKind, setRegKind] = useState<'local' | 'cloud_vm' | 'team_machine' | 'home_server'>('local')
  const [regCaps, setRegCaps] = useState('')
  const [regBusy, setRegBusy] = useState(false)

  // Auto-refresh
  const loadWorkers = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch('/api/workers').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      setWorkers((res as { workers: Worker[] }).workers ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workers')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadLeases = useCallback(async () => {
    try {
      const res = await fetch('/api/workers/leases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then((r) => (r.ok ? r.json() : null))
      if (res) setLeases((res as { leases: Lease[] }).leases ?? [])
    } catch {
      // silently fall back
    }
  }, [])

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/workers/summary').then((r) => (r.ok ? r.json() : null))
      if (res) setSummary((res as { summary: WorkerSummary }).summary ?? null)
    } catch {
      // silently fall back
    }
  }, [])

  const refreshAll = useCallback(() => {
    void loadWorkers()
    void loadLeases()
    void loadSummary()
  }, [loadWorkers, loadLeases, loadSummary])

  useEffect(() => {
    refreshAll()
    const interval = setInterval(refreshAll, 30_000)
    return () => clearInterval(interval)
  }, [refreshAll])

  // Registration
  async function handleRegister() {
    if (!regName.trim()) return
    setRegBusy(true)
    try {
      const caps = regCaps.trim()
        ? regCaps.split(',').map((c) => c.trim()).filter(Boolean)
        : []
      const res = await fetch('/api/workers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: regName.trim(), kind: regKind, capabilities: caps }),
      })
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        setError(errBody.error ?? `HTTP ${res.status}`)
        return
      }
      setRegOpen(false)
      setRegName('')
      setRegKind('local')
      setRegCaps('')
      void refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setRegBusy(false)
    }
  }

  // Heartbeat
  async function handleHeartbeat(workerId: string) {
    setHeartbeatBusy(workerId)
    try {
      await fetch(`/api/workers/${encodeURIComponent(workerId)}/heartbeat`, { method: 'POST' })
    } catch (err) {
      console.warn(`[WorkersPage] Heartbeat failed for worker ${workerId}:`, err)
    } finally {
      setHeartbeatBusy(null)
    }
  }

  // Claim / Release
  async function handleClaim(workerId: string) {
    setActionBusy(workerId)
    try {
      const taskId = `task-${Date.now()}`
      await fetch(`/api/workers/${encodeURIComponent(workerId)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId }),
      })
      void refreshAll()
    } catch (err) {
      console.warn(`[WorkersPage] Claim failed for worker ${workerId}:`, err)
    } finally {
      setActionBusy(null)
    }
  }

  async function handleRelease(leaseId: string) {
    setActionBusy(leaseId)
    try {
      await fetch(`/api/workers/leases/${encodeURIComponent(leaseId)}/release`, { method: 'POST' })
      void refreshAll()
    } catch (err) {
      console.warn(`[WorkersPage] Release failed for lease ${leaseId}:`, err)
    } finally {
      setActionBusy(null)
    }
  }

  const counts = {
    online: workers.filter((w) => w.status === 'online').length,
    busy: workers.filter((w) => w.status === 'busy').length,
    offline: workers.filter((w) => w.status === 'offline' || w.status === 'private').length,
  }

  const activeLeases = leases.filter((l) => l.status === 'active')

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
                <Button variant="default" size="sm" onClick={() => setRegOpen(true)}>
                  <Plus className="mr-1 size-4" />
                  Register Worker
                </Button>
                {regOpen && (
                  <Dialog open={true} onOpenChange={setRegOpen}>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Register Worker</DialogTitle>
                        <DialogDescription>
                          Add a new worker node to the cluster.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="flex flex-col gap-4 py-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted-foreground">Worker Name</label>
                          <Input placeholder="my-agent" value={regName} onChange={(e) => setRegName(e.target.value)} />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted-foreground">Kind</label>
                          <select
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={regKind}
                            onChange={(e) => setRegKind(e.target.value as typeof regKind)}
                          >
                            <option value="local">local</option>
                            <option value="cloud_vm">cloud_vm</option>
                            <option value="team_machine">team_machine</option>
                            <option value="home_server">home_server</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-muted-foreground">
                            Capabilities (comma-separated)
                          </label>
                          <Textarea
                            placeholder="code, review, debug"
                            value={regCaps}
                            onChange={(e) => setRegCaps(e.target.value)}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setRegOpen(false)}>Cancel</Button>
                        <Button onClick={() => void handleRegister()} disabled={regBusy || !regName.trim()}>
                          {regBusy ? <Loader2 className="mr-1 size-4 animate-spin" /> : null}
                          Register
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
                <Button variant="outline" size="sm" onClick={refreshAll} disabled={loading}>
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
                {counts.online} online
              </Badge>
              <Badge variant="outline" className="border-zinc-500/30 text-zinc-600 dark:text-zinc-400">
                {counts.busy} busy
              </Badge>
              <Badge variant="outline" className="border-red-500/30 text-red-600 dark:text-red-400">
                {counts.offline} offline
              </Badge>
              {summary && (
                <>
                  <Badge variant="outline" className="border-blue-500/30 text-blue-600 dark:text-blue-400">
                    {summary.leases} leases
                  </Badge>
                  <Badge variant="outline" className="border-purple-500/30 text-purple-600 dark:text-purple-400">
                    {summary.standby} standby
                  </Badge>
                  <Badge variant="outline" className="border-violet-500/30 text-violet-600 dark:text-violet-400">
                    {summary.private} private
                  </Badge>
                </>
              )}
            </div>
          </CardHeader>
        </Card>

        {error && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50/50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
            {error}
          </div>
        )}

        <Tabs defaultValue="workers" className="w-full">
          <TabsList>
            <TabsTrigger value="workers">Workers</TabsTrigger>
            <TabsTrigger value="leases">
              Leases
              {activeLeases.length > 0 && (
                <span className="ml-1.5 rounded-full bg-primary/20 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                  {activeLeases.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* ─── Workers Tab ─────────────────────────────────── */}
          <TabsContent value="workers">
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
                        <Th className="text-right">Actions</Th>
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
                            <Meter value={worker.cpuPercent} unit="%" high={80} />
                          </Td>
                          <Td>
                            <MemoryMeter usedMb={worker.memoryUsedMb} totalMb={worker.memoryTotalMb} high={80} />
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
                            <span className={cn('text-xs', worker.currentTaskId ? 'text-foreground' : 'text-muted-foreground')}>
                              {worker.currentTaskId ?? '—'}
                            </span>
                          </Td>
                          <Td className="text-right">
                            <div className="flex items-center justify-end gap-1">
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
                              {worker.status !== 'offline' && worker.status !== 'private' && (
                                <Button
                                  size="icon-xs"
                                  variant="outline"
                                  title="Claim task"
                                  disabled={actionBusy === worker.id}
                                  onClick={() => void handleClaim(worker.id)}
                                >
                                  {actionBusy === worker.id ? (
                                    <Loader2 className="size-3 animate-spin" />
                                  ) : (
                                    <span className="text-[10px] font-bold">C</span>
                                  )}
                                </Button>
                              )}
                            </div>
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </ScrollArea>
            </Card>
          </TabsContent>

          {/* ─── Leases Tab ──────────────────────────────────── */}
          <TabsContent value="leases">
            <Card className="border-border/70 bg-card/95 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Active Leases</CardTitle>
                <CardDescription>
                  {activeLeases.length} active lease{activeLeases.length !== 1 ? 's' : ''}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activeLeases.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">No active leases.</div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {activeLeases.map((lease) => {
                      const worker = workers.find((w) => w.id === lease.workerId)
                      const expiresIn = lease.expiresAt
                        ? Math.max(0, Math.floor((lease.expiresAt - Date.now()) / 1000))
                        : 0
                      return (
                        <div
                          key={lease.id}
                          className="flex items-center justify-between rounded-lg border border-border/50 bg-muted/20 px-4 py-3"
                        >
                          <div className="flex flex-col gap-1 text-sm">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{worker?.name ?? lease.workerId}</span>
                              <Badge variant="secondary" className="text-[10px]">{lease.taskId}</Badge>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              project: {lease.projectId || '—'} &middot; expires in {formatDuration(expiresIn)}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 hover:text-red-700"
                            disabled={actionBusy === lease.id}
                            onClick={() => void handleRelease(lease.id)}
                          >
                            {actionBusy === lease.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              'Release'
                            )}
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Summary card */}
            {summary && (
              <Card className="mt-4 border-border/70 bg-card/95 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base">Cluster Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                    <SummaryStat label="Total" value={summary.total} color="text-foreground" />
                    <SummaryStat label="Online" value={summary.online} color="text-green-600 dark:text-green-400" />
                    <SummaryStat label="Busy" value={summary.busy} color="text-amber-600 dark:text-amber-400" />
                    <SummaryStat label="Standby" value={summary.standby} color="text-zinc-600 dark:text-zinc-400" />
                    <SummaryStat label="Offline" value={summary.offline} color="text-red-600 dark:text-red-400" />
                    <SummaryStat label="Private" value={summary.private} color="text-purple-600 dark:text-purple-400" />
                    <SummaryStat label="Active Leases" value={summary.leases} color="text-blue-600 dark:text-blue-400" />
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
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
    online: { label: 'Online', dot: 'bg-green-500' },
    busy: { label: 'Busy', dot: 'bg-amber-500' },
    standby: { label: 'Standby', dot: 'bg-zinc-400' },
    offline: { label: 'Offline', dot: 'bg-red-400' },
    private: { label: 'Private', dot: 'bg-purple-400' },
  }
  const { label, dot } = config[status]
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
      <span className={cn('size-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}

function Meter({ value, unit, high }: { value: number | null; unit: string; high: number }) {
  if (value === null || value === undefined) {
    return <span className="text-[11px] text-muted-foreground">—</span>
  }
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

function MemoryMeter({ usedMb, totalMb, high }: { usedMb: number | null; totalMb: number | null; high: number }) {
  if (usedMb === null || usedMb === undefined || totalMb === null || totalMb === undefined || totalMb === 0) {
    return <span className="text-[11px] text-muted-foreground">—</span>
  }
  const pct = Math.round((usedMb / totalMb) * 100)
  const color = pct >= high ? 'bg-red-500' : pct >= high * 0.75 ? 'bg-amber-500' : 'bg-green-500'
  const gbUsed = (usedMb / 1024).toFixed(1)
  const gbTotal = (totalMb / 1024).toFixed(1)
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {gbUsed}/{gbTotal}GB
      </span>
    </div>
  )
}

function SummaryStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-border/40 bg-muted/10 px-3 py-2.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className={cn('text-lg font-semibold tabular-nums', color)}>{value}</span>
    </div>
  )
}

function formatRelativeTime(ts: number | null): string {
  if (ts === null || ts === undefined) return '—'
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  return `${Math.floor(hrs / 24)}d`
}

function formatDuration(seconds: number): string {
  if (seconds <= 0) return 'expired'
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins < 1) return `${secs}s`
  if (mins < 60) return `${mins}m ${secs}s`
  const hrs = Math.floor(mins / 60)
  const remainMins = mins % 60
  return `${hrs}h ${remainMins}m`
}
