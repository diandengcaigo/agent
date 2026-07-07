'use client'

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileCode,
  Loader2,
  RefreshCw,
  Shield,
  User,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type RiskLevel = 'low' | 'medium' | 'high'

interface ApprovalItem {
  id: string
  projectId: string
  projectName: string
  riskLevel: RiskLevel
  title: string
  affectedFiles: string[]
  requestedBy: string
  requestedAt: number
  status: 'pending' | 'approved' | 'rejected'
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function MobileApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  async function loadApprovals() {
    setLoading(true)
    try {
      const res = await fetch('/api/mobile/approvals')
      if (res.ok) {
        const json = (await res.json()) as { approvals: ApprovalItem[] }
        setApprovals(json.approvals)
      } else {
        throw new Error(`HTTP ${res.status}`)
      }
    } catch {
      // Fallback demo data
      setApprovals([
        { id: 'appr_1', projectId: 'proj_1', projectName: 'api-gateway', riskLevel: 'high', title: 'Deploy to production: release v2.3.1', affectedFiles: ['deploy/prod.yml', 'docker-compose.yml'], requestedBy: 'Agent plutus', requestedAt: Date.now() - 60_000, status: 'pending' },
        { id: 'appr_2', projectId: 'proj_2', projectName: 'frontend-app', riskLevel: 'medium', title: 'Merge PR #142: new dashboard layout', affectedFiles: ['src/pages/dashboard.tsx', 'src/components/chart.tsx'], requestedBy: 'Agent clio', requestedAt: Date.now() - 300_000, status: 'pending' },
        { id: 'appr_3', projectId: 'proj_4', projectName: 'data-pipeline', riskLevel: 'high', title: 'Run SQL migration: add user_preferences table', affectedFiles: ['migrations/004_add_preferences.sql'], requestedBy: 'Agent polymnia', requestedAt: Date.now() - 600_000, status: 'pending' },
        { id: 'appr_4', projectId: 'proj_1', projectName: 'api-gateway', riskLevel: 'low', title: 'Bump dependency: lodash 4.17.21 → 4.17.22', affectedFiles: ['package.json', 'pnpm-lock.yaml'], requestedBy: 'Agent plutus', requestedAt: Date.now() - 1_800_000, status: 'pending' },
      ])
    } finally {
      setLoading(false)
    }
  }

  async function handleAction(approvalId: string, action: 'approve' | 'reject') {
    try {
      const res = await fetch(`/api/mobile/approvals/${approvalId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        setApprovals((prev) => prev.filter((a) => a.id !== approvalId))
      }
    } catch {
      // Silently fail — optimistic UI
      setApprovals((prev) => prev.filter((a) => a.id !== approvalId))
    }
  }

  useEffect(() => {
    void loadApprovals()
  }, [])

  const pendingApprovals = approvals.filter((a) => a.status === 'pending')
  const riskCounts = {
    high: pendingApprovals.filter((a) => a.riskLevel === 'high').length,
    medium: pendingApprovals.filter((a) => a.riskLevel === 'medium').length,
    low: pendingApprovals.filter((a) => a.riskLevel === 'low').length,
  }

  return (
    <main className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-border/50 bg-background/95 backdrop-blur-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Link href="/mobile" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" />
            </Link>
            <h1 className="text-base font-semibold">审批队列</h1>
          </div>
          <button
            type="button"
            onClick={() => void loadApprovals()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted/60 active:bg-muted disabled:opacity-50"
            aria-label="Refresh"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        {/* Risk summary */}
        <div className="flex gap-2">
          <RiskBadge level="high" count={riskCounts.high} />
          <RiskBadge level="medium" count={riskCounts.medium} />
          <RiskBadge level="low" count={riskCounts.low} />
        </div>

        {/* Approval list */}
        <div className="space-y-2">
          {loading && approvals.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              加载中...
            </div>
          ) : pendingApprovals.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-sm text-muted-foreground">
              <CheckCircle2 className="mb-2 size-8 text-green-500" />
              暂无待审批项
            </div>
          ) : (
            pendingApprovals.map((approval) => {
              const isExpanded = expandedId === approval.id
              return (
                <Card key={approval.id} className="border-border/70 bg-card/95 shadow-sm">
                  <div className="p-3">
                    <button
                      type="button"
                      className="flex w-full items-start gap-3 text-left"
                      onClick={() => setExpandedId(isExpanded ? null : approval.id)}
                    >
                      <div className="mt-0.5 shrink-0">
                        <RiskIcon level={approval.riskLevel} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium leading-snug">{approval.title}</span>
                          {isExpanded ? <ChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" /> : <ChevronRight className="ml-auto size-3.5 shrink-0 text-muted-foreground" />}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>{approval.projectName}</span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <User className="size-3" />
                            {approval.requestedBy}
                          </span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Clock className="size-3" />
                            {formatRelativeTime(approval.requestedAt)}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Expanded detail */}
                    {isExpanded && (
                      <div className="mt-3 space-y-3 border-t border-border/40 pt-3">
                        {/* Risk level */}
                        <div className="flex items-center gap-2">
                          <Shield className="size-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">风险等级:</span>
                          <RiskLabel level={approval.riskLevel} />
                        </div>

                        {/* Affected files */}
                        {approval.affectedFiles.length > 0 && (
                          <div>
                            <div className="mb-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <FileCode className="size-3" />
                              影响文件
                            </div>
                            <ul className="space-y-1">
                              {approval.affectedFiles.map((file) => (
                                <li key={file} className="rounded-md bg-muted/30 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">
                                  {file}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Action buttons */}
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleAction(approval.id, 'approve')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-500/10 px-3 py-2 text-sm font-medium text-green-600 transition-colors active:bg-green-500/20 dark:text-green-400"
                          >
                            <CheckCircle2 className="size-4" />
                            批准
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAction(approval.id, 'reject')}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 transition-colors active:bg-red-500/20 dark:text-red-400"
                          >
                            <XCircle className="size-4" />
                            拒绝
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              )
            })
          )}
        </div>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function RiskBadge({ level, count }: { level: RiskLevel; count: number }) {
  if (count === 0) return null
  const colors = {
    high: 'border-red-500/30 text-red-600 dark:text-red-400 bg-red-500/5',
    medium: 'border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/5',
    low: 'border-green-500/30 text-green-600 dark:text-green-400 bg-green-500/5',
  }
  return (
    <Badge variant="outline" className={cn('flex items-center gap-1 px-2.5 py-1', colors[level])}>
      <AlertTriangle className="size-3" />
      {level === 'high' ? '高风险' : level === 'medium' ? '中风险' : '低风险'} {count}
    </Badge>
  )
}

function RiskIcon({ level }: { level: RiskLevel }) {
  const colors = {
    high: 'text-red-500 bg-red-500/10',
    medium: 'text-amber-500 bg-amber-500/10',
    low: 'text-green-500 bg-green-500/10',
  }
  return (
    <span className={cn('flex size-7 items-center justify-center rounded-full', colors[level])}>
      <AlertTriangle className="size-3.5" />
    </span>
  )
}

function RiskLabel({ level }: { level: RiskLevel }) {
  const labels = { high: '高风险', medium: '中风险', low: '低风险' }
  const colors = {
    high: 'border-red-500/30 text-red-600 dark:text-red-400',
    medium: 'border-amber-500/30 text-amber-600 dark:text-amber-400',
    low: 'border-green-500/30 text-green-600 dark:text-green-400',
  }
  return <Badge variant="outline" className={cn('text-[10px]', colors[level])}>{labels[level]}</Badge>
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
