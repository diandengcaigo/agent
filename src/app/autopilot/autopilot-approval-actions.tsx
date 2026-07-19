'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

export function AutopilotApprovalButton({
  candidateId,
  disabled,
}: {
  candidateId: string
  disabled: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function createApproval() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/autopilot/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateId,
          requestedBy: 'autopilot',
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
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || busy}
        onClick={() => void createApproval()}
      >
        {busy ? 'Creating…' : 'Create approval'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}
