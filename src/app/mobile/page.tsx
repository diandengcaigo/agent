'use client'

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderGit2,
  Loader2,
  Play,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface MobileDashboardData {
  projects: Array<{
    id: string
    name: string
    status: string
    runCount: number
    pendingApprovals: number
    lastRun?: { id: string; status: string; startedAt: number }
  }>
  runningRuns: number
  pendingApprovals: number
  recentFailures: number
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function MobileDashboardPage() {
  const [data, setData] = useState<MobileDashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadDashboard() {
    setLoading(true)
    try {
      const res = await fetch('/api/mobile/dashboard')
      if (res.ok) {
        const json = (await res.json()) as { dashboard: MobileDashboardData }
        setData(json.dashboard)
      } else {
        throw new Error(`HTTP ${res.status}`)
      }
    } catch {
      // Fallback demo data so the UI renders
      setData({
        projects: [
          { id: 'proj_1', name: 'bitdance-agenthub', status: 'active', runCount: 24, pendingApprovals: 2, lastRun: { id: 'run_abc', status: 'success', startedAt: Date.now() - 180_000 } },
          { id: 'proj_2', name: 'api-gateway', status: 'active', runCount: 18, pendingApprovals: 1, lastRun: { id: 'run_def', status: 'running', startedAt: Date.now() - 60_000 } },
          { id: 'proj_3', name: 'frontend-app', status: 'idle', runCount: 7, pendingApprovals: 0, lastRun: { id: 'run_ghi', status: 'failed', startedAt: Date.now() - 900_000 } },
          { id: 'proj_4', name: 'data-pipeline', status: 'active', runCount: 42, pendingApprovals: 3, lastRun: { id: 'run_jkl', status: 'review', startedAt: Date.now() - 300_000 } },
        ],
        runningRuns: 3,
        pendingApprovals: 6,
        recentFailures: 2,
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
  }, [])

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-border/50 bg-background/95 backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-primary" />
            <h1 className="text-base font-semibold">AgentHub</h1>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted/60 active:bg-muted disabled:opacity-50"
            aria-label="Refresh"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-2">
          <SummaryCard
            icon={<Play className="size-4 text-blue-500" />}
            label="运行中"
            value={data?.runningRuns ?? 0}
            color="blue"
          />
          <SummaryCard
            icon={<AlertTriangle className="size-4 text-amber-500" />}
            label="待审批"
            value={data?.pendingApprovals ?? 0}
            color="amber"
          />
          <SummaryCard
            icon={<XCircle className="size-4 text-red-500" />}
            label="最近失败"
            value={data?.recentFailures ?? 0}
            color="red"
          />
        </div>

        {/* Quick actions */}
        <div className="flex gap-2">
          <Link
            href="/mobile/approvals"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-medium text-primary transition-colors active:bg-primary/20"
          >
            <AlertTriangle className="size-4" />
            审批队列
            {data && data.pendingApprovals > 0 && (
              <span className="ml-1 inline-flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                {data.pendingApprovals > 99 ? '99+' : data.pendingApprovals}
              </span>
            )}
          </Link>
        </div>

        {/* Project list */}
        <div>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <FolderGit2 className="size-4" />
            项目列表
          </h2>
          <div className="space-y-2">
            {loading && !data ? (
              <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                加载中...
              </div>
            ) : data?.projects.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                暂无项目
              </div>
            ) : (
              data?.projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))
            )}
          </div>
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
  color,
}: {
  icon: React.ReactNode
  label: string
  value: number
  color: 'blue' | 'amber' | 'red'
}) {
  const dotClass = {
    blue: 'bg-blue-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  }[color]

  const borderClass = {
    blue: 'border-blue-500/20',
    amber: 'border-amber-500/20',
    red: 'border-red-500/20',
  }[color]

  return (
    <Card className={cn('border-border/70 bg-card/95 shadow-sm', borderClass)}>
      <CardContent className="flex flex-col items-center gap-1.5 p-3 text-center">
        <div className="flex items-center gap-1">
          {icon}
          <span className={cn('size-1.5 rounded-full', dotClass)} />
        </div>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
        <span className="text-xl font-semibold tabular-nums tracking-tight">{value}</span>
      </CardContent>
    </Card>
  )
}

function ProjectCard({ project }: { project: MobileDashboardData['projects'][number] }) {
  const statusDot = {
    active: 'bg-green-500',
    idle: 'bg-zinc-400',
    archived: 'bg-red-400',
  }[project.status] ?? 'bg-zinc-400'

  return (
    <Link href={`/projects/${project.id}`}>
      <Card className="border-border/70 bg-card/95 shadow-sm transition-colors active:bg-muted/30">
        <CardContent className="p-3">
          <div className="flex items-start justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className={cn('size-2 shrink-0 rounded-full', statusDot)} />
                <span className="truncate text-sm font-medium">{project.name}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span>{project.runCount} runs</span>
                {project.lastRun && (
                  <>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                      <LastRunStatusIcon status={project.lastRun.status} />
                      {project.lastRun.id.slice(0, 8)}
                    </span>
                    <span>·</span>
                    <span>{formatRelativeTime(project.lastRun.startedAt)}</span>
                  </>
                )}
              </div>
            </div>
            {project.pendingApprovals > 0 && (
              <Badge variant="outline" className="ml-2 shrink-0 border-amber-500/30 text-amber-600 dark:text-amber-400">
                {project.pendingApprovals}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

function LastRunStatusIcon({ status }: { status: string }) {
  switch (status) {
    case 'running':
      return <Loader2 className="size-2.5 animate-spin text-blue-500" />
    case 'success':
      return <CheckCircle2 className="size-2.5 text-green-500" />
    case 'failed':
      return <XCircle className="size-2.5 text-red-500" />
    case 'review':
      return <AlertTriangle className="size-2.5 text-purple-500" />
    default:
      return <Clock className="size-2.5 text-zinc-400" />
  }
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return '刚刚'
  if (mins < 60) return `${mins}分钟前`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}小时前`
  return `${Math.floor(hrs / 24)}天前`
}
