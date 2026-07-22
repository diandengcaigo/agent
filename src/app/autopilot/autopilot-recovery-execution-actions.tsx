'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'

export function AutopilotRecoveryExecutionButton({
  approvalId,
  expectedVersion,
  disabled,
}: {
  approvalId: string
  expectedVersion: number
  disabled: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function executeRecovery() {
    setBusy(true)
    setError(null)
    try {
      const response = await fetch('/api/autopilot/recovery-executions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          approvalId,
          expectedVersion,
          executedBy: 'autopilot',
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
        onClick={() => void executeRecovery()}
      >
        {busy ? 'Executing...' : 'Execute recovery'}
      </Button>
      {error ? <div className="text-[11px] text-destructive">{error}</div> : null}
    </div>
  )
}
