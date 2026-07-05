'use client'

import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Terminal,
  Users,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface HealthSummary {
  totalProjects: number
  runningTasks: number
  pendingApprovals: number
  activeWorkers: number
  idleWorkers: number
  totalWorkers: number
}

interface ActivityItem {
  id: string
  type: 'run' | 'approval' | 'deploy' | 'error' | 'review'
  message: string
  timestamp: number
  projectName?: string
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function ConsolePage() {
  const [health, setHealth] = useState<HealthSummary>({
    totalProjects: 0,
    runningTasks: 0,
    pendingApprovals: 0,
    activeWorkers: 0,
    idleWorkers: 0,
    totalWorkers: 0,
  })
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function loadDashboard() {
    setError(null)
    try {
      const [healthRes, activityRes] = await Promise.all([
        fetch('/api/console/health').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
        fetch('/api/console/activities').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
      ])
      setHealth(healthRes as HealthSummary)
      setActivities((activityRes as { items: ActivityItem[] }).items ?? [])
    } catch (err) {
      // Fallback: use demo data so the UI renders
      setHealth({ totalProjects: 12, runningTasks: 3, pendingApprovals: 5, activeWorkers: 4, idleWorkers: 2, totalWorkers: 6 })
      setActivities([
        { id: '1', type: 'run', message: 'Agent plutus completed code review', timestamp: Date.now() - 120_000, projectName: 'bitdance-agenthub' },
        { id: '2', type: 'approval', message: 'Pending approval: deploy to production', timestamp: Date.now() - 300_000, projectName: 'api-gateway' },
        { id: '3', type: 'error', message: 'Worker node-3 heartbeat timeout', timestamp: Date.now() - 600_000 },
        { id: '4', type: 'deploy', message: 'hotfix/v1.2 deployed to staging', timestamp: Date.now() - 900_000, projectName: 'frontend-app' },
        { id: '5', type: 'review', message: 'Run #87 requires human review', timestamp: Date.now() - 1_800_000, projectName: 'data-pipeline' },
      ] as ActivityItem[])
      if (err instanceof Error && !String(err).includes('demo')) {
        setError('Failed to load dashboard data; showing sample data')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
  }, [])

  const workerUtilisation = health.totalWorkers > 0
    ? Math.round((health.activeWorkers / health.totalWorkers) * 100)
    : 0

  return (
    <main className="min-h-screen overflow-y-auto bg-gradient-to-b from-background via-muted/5 to-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        {/* Header */}
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Terminal className="size-5 text-primary" />
                  AgentOps Console
                </CardTitle>
                <CardDescription className="mt-1">
                  Vibemux-style execution control dashboard — monitor workers, runs, and approvals.
                </CardDescription>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => void loadDashboard()} disabled={loading}>
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Refresh
                </Button>
                <Link href="/workers" className="shrink-0">
                  <Button variant="default" size="sm">
                    <Server className="size-4" />
                    Workers
                  </Button>
                </Link>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary">{health.totalProjects} projects</Badge>
              <Badge variant="outline" className="border-blue-500/30 text-blue-600 dark:text-blue-400">
                {health.runningTasks} running
              </Badge>
              <Badge variant="outline" className="border-amber-500/30 text-amber-600 dark:text-amber-400">
                {health.pendingApprovals} pending
              </Badge>
              <Badge variant="outline">{health.totalWorkers} workers</Badge>
            </div>
          </CardHeader>
        </Card>

        {error && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-50/50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
            {error}
          </div>
        )}

        {/* Health summary cards */}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={<Activity className="size-4 text-blue-500" />}
            label="Running Tasks"
            value={health.runningTasks}
            sub={`${health.runningTasks} active`}
            color="blue"
          />
          <SummaryCard
            icon={<AlertTriangle className="size-4 text-amber-500" />}
            label="Pending Approvals"
            value={health.pendingApprovals}
            sub="Awaiting human decision"
            color="amber"
          />
          <SummaryCard
            icon={<Cpu className="size-4 text-green-500" />}
            label="Workers"
            value={`${health.activeWorkers}/${health.totalWorkers}`}
            sub={`${workerUtilisation}% utilised`}
            color="green"
          />
          <SummaryCard
            icon={<Globe className="size-4 text-purple-500" />}
            label="Projects"
            value={health.totalProjects}
            sub="Across all workspaces"
            color="purple"
          />
        </div>

        {/* Quick action buttons */}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="default">
            <Play className="size-4" />
            New Run
          </Button>
          <Button size="sm" variant="outline">
            <CheckCircle2 className="size-4" />
            Approvals
          </Button>
          <Button size="sm" variant="outline">
            <Users className="size-4" />
            Agents
          </Button>
          <Button size="sm" variant="outline">
            <Activity className="size-4" />
            Audit Log
          </Button>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          {/* Recent activity feed */}
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="border-b border-border/50 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Activity className="size-4 text-muted-foreground" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="max-h-[360px]">
                {loading ? (
                  <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Loading activity...
                  </div>
                ) : activities.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">No recent activity.</div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {activities.map((item) => (
                      <div key={item.id} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/30">
                        <ActivityDot type={item.type} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug">{item.message}</p>
                          <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                            <span>{formatRelativeTime(item.timestamp)}</span>
                            {item.projectName && (
                              <>
                                <span>·</span>
                                <span className="font-medium">{item.projectName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Worker status summary */}
          <Card className="border-border/70 bg-card/95 shadow-sm">
            <CardHeader className="border-b border-border/50 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Server className="size-4 text-muted-foreground" />
                Worker Status
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              <WorkerStatRow label="Active" count={health.activeWorkers} total={health.totalWorkers} color="bg-green-500" />
              <WorkerStatRow label="Idle" count={health.idleWorkers} total={health.totalWorkers} color="bg-zinc-400" />
              <WorkerStatRow label="Offline" count={health.totalWorkers - health.activeWorkers - health.idleWorkers} total={health.totalWorkers} color="bg-red-400" />
              <div className="mt-4 pt-3 border-t border-border/50">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Cluster health</span>
                  <span className={cn('font-medium tabular-nums', workerUtilisation > 80 ? 'text-amber-500' : workerUtilisation < 30 ? 'text-zinc-500' : 'text-green-500')}>
                    {workerUtilisation}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      workerUtilisation > 80 ? 'bg-amber-500' : workerUtilisation < 30 ? 'bg-zinc-400' : 'bg-green-500',
                    )}
                    style={{ width: `${workerUtilisation}%` }}
                  />
                </div>
              </div>
              <div className="pt-2">
                <Link
                  href="/workers"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  View all workers
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function SummaryCard({
  icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  sub: string
  color: 'blue' | 'amber' | 'green' | 'purple'
}) {
  const borderColor = {
    blue: 'border-blue-500/20',
    amber: 'border-amber-500/20',
    green: 'border-green-500/20',
    purple: 'border-purple-500/20',
  }[color]

  return (
    <Card className={cn('border-border/70 bg-card/95 shadow-sm', borderColor)}>
      <CardContent className="flex items-start gap-3 p-4">
        <div className="mt-0.5 shrink-0 rounded-lg bg-background p-2 shadow-sm">{icon}</div>
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityDot({ type }: { type: ActivityItem['type'] }) {
  const colors: Record<ActivityItem['type'], string> = {
    run: 'bg-blue-500',
    approval: 'bg-amber-500',
    deploy: 'bg-green-500',
    error: 'bg-red-500',
    review: 'bg-purple-500',
  }
  return <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', colors[type])} />
}

function WorkerStatRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm">
        <span className={cn('size-2 rounded-full', color)} />
        <span>{label}</span>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="font-medium tabular-nums text-foreground">{count}</span>
        <span>{pct}%</span>
      </div>
    </div>
  )
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}
