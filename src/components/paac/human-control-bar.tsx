'use client'

import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type ControlAction =
  | 'approve'
  | 'retry'
  | 'take_over'
  | 'pause'
  | 'reject'
  | 'merge'
  | 'resume'

export interface HumanControlBarProps {
  runId: string
  taskId?: string
  projectId?: string
  /** Whether the run is paused. Default false. */
  paused?: boolean
  onAction?: (action: ControlAction, reason?: string) => Promise<void>
  className?: string
  /** Disable all controls (e.g. when no longer actionable). */
  disabled?: boolean
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function HumanControlBar({
  runId,
  taskId,
  projectId,
  paused = false,
  onAction,
  className,
  disabled = false,
}: HumanControlBarProps) {
  const [busy, setBusy] = useState<ControlAction | null>(null)
  const [internalPaused, setInternalPaused] = useState(paused)

  /** Map action to API endpoint segment */
  function endpointForAction(action: ControlAction): string {
    switch (action) {
      case 'approve':
        return 'approve'
      case 'reject':
        return 'reject'
      case 'retry':
        return 'retry'
      default:
        return ''
    }
  }

  async function handleAction(action: ControlAction) {
    setBusy(action)

    try {
      const endpoint = endpointForAction(action)

      if (action === 'merge') {
        // Call the create-pr endpoint with branch name
        const branchName = `review/${runId}`
        const res = await fetch(`/api/reviews/${runId}/create-pr`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ branchName }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || `${action} failed: ${res.status}`)
        }
      } else if (endpoint) {
        // Real API call for approve / reject / retry
        const res = await fetch(`/api/reviews/${runId}/${endpoint}`, { method: 'POST' })
        if (!res.ok) {
          throw new Error(`${action} failed: ${res.status}`)
        }
      } else if (action === 'pause' || action === 'resume') {
        // Pause/Resume: toggle local state, no API yet
        setInternalPaused(action === 'pause')
      } else if (action === 'take_over') {
        // Take Over: console.log for now
        console.log('[HumanControlBar] Take Over', runId)
      }

      // Notify parent via callback if provided
      if (onAction) {
        await onAction(action)
      }

      console.log(
        `[HumanControlBar] ${action} — runId=${runId}, taskId=${taskId ?? 'n/a'}, projectId=${projectId ?? 'n/a'}`,
      )
    } catch (err) {
      console.error(`[HumanControlBar] ${action} failed:`, err)
    } finally {
      setBusy(null)
    }
  }

  const effectivePaused = internalPaused

  return (
    <div
      className={cn(
        'surface-panel-soft flex flex-wrap items-center gap-1.5 rounded-xl px-3 py-2',
        className,
      )}
    >
      {/* Approve - green */}
      <ControlButton
        label="Approve"
        icon={<CheckCircle2 className="size-3.5" />}
        action="approve"
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction('approve')}
        className="border-green-500/40 bg-green-500/10 text-green-700 hover:bg-green-500/20 dark:text-green-400 dark:hover:bg-green-500/20"
      />

      {/* Retry - amber */}
      <ControlButton
        label="Retry"
        icon={<RefreshCw className="size-3.5" />}
        action="retry"
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction('retry')}
        className="border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400 dark:hover:bg-amber-500/20"
      />

      {/* Take Over - danger */}
      <ControlButton
        label="Take Over"
        icon={<ShieldAlert className="size-3.5" />}
        action="take_over"
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction('take_over')}
        className="border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-400 dark:hover:bg-red-500/20"
      />

      {/* Pause / Resume */}
      <ControlButton
        label={effectivePaused ? 'Resume' : 'Pause'}
        icon={effectivePaused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
        action={effectivePaused ? 'resume' : 'pause'}
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction(effectivePaused ? 'resume' : 'pause')}
        className="border-zinc-500/40 bg-zinc-500/10 text-zinc-700 hover:bg-zinc-500/20 dark:text-zinc-300 dark:hover:bg-zinc-500/20"
      />

      {/* Divider */}
      <span className="mx-1 h-5 w-px bg-border/60" />

      {/* Reject */}
      <ControlButton
        label="Reject"
        icon={<XCircle className="size-3.5" />}
        action="reject"
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction('reject')}
        className="border-red-500/40 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
        variant="ghost"
      />

      {/* Merge */}
      <ControlButton
        label="Merge"
        icon={<GitMerge className="size-3.5" />}
        action="merge"
        busy={busy}
        disabled={disabled}
        onClick={() => void handleAction('merge')}
        className="border-purple-500/40 text-purple-700 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/40"
        variant="ghost"
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ControlButton({
  label,
  icon,
  action,
  busy,
  disabled,
  onClick,
  className,
  variant = 'outline',
}: {
  label: string
  icon: React.ReactNode
  action: ControlAction | 'resume'
  busy: ControlAction | null
  disabled: boolean
  onClick: () => void
  className?: string
  variant?: 'outline' | 'ghost'
}) {
  const isBusy = busy === action
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={disabled || isBusy}
      onClick={onClick}
      className={cn(
        'h-7 gap-1 px-2.5 text-[11px] font-medium',
        isBusy && 'animate-pulse',
        className,
      )}
    >
      {isBusy ? <AlertTriangle className="size-3 animate-pulse" /> : icon}
      {label}
    </Button>
  )
}
