'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

export function SaveGraphDraftButton({
  projectId,
}: {
  projectId: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function saveDraft() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/agentops/graphs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          savedBy: 'operator',
          reason: 'Manual Graph Draft Persistence Gate save.',
        }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void saveDraft()}>
        {busy ? 'Saving...' : 'Save draft'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}

export function RequestGraphDraftReviewButton({
  projectId,
  disabled,
}: {
  projectId: string
  disabled?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function requestReview() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/agentops/graphs/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          requestedBy: 'operator',
          reason: 'Manual Draft Review Gate request.',
        }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" size="sm" variant="outline" disabled={busy || disabled} onClick={() => void requestReview()}>
        {busy ? 'Requesting...' : 'Request review'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}

export function RequestCheckpointReplayApprovalButton({
  projectId,
  checkpointId,
  disabled,
}: {
  projectId: string
  checkpointId: string | null
  disabled?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function requestApproval() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/agentops/graphs/replay/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          checkpointId,
          requestedBy: 'operator',
          reason: 'Manual Replay Approval Gate request.',
        }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" size="sm" variant="outline" disabled={busy || disabled} onClick={() => void requestApproval()}>
        {busy ? 'Requesting...' : 'Request replay approval'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}

export function RequestCheckpointReplayResumeApprovalButton({
  projectId,
  approvalId,
  disabled,
}: {
  projectId: string
  approvalId: string | null
  disabled?: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function requestApproval() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/agentops/graphs/replay/resume-approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          approvalId,
          requestedBy: 'operator',
          reason: 'Manual Replay Resume Approval Gate request.',
        }),
      })
      const payload = await response.json().catch(() => ({})) as { error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-1">
      <Button type="button" size="sm" variant="outline" disabled={busy || disabled} onClick={() => void requestApproval()}>
        {busy ? 'Requesting...' : 'Request resume approval'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}
