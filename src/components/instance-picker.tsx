'use client'

import { Database, FolderOpen, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Props {
  dataDir: string
  isFirstRun: boolean
}

export function InstancePicker({ dataDir, isFirstRun }: Props) {
  const router = useRouter()
  const [state, setState] = useState<'idle' | 'creating' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [customDir, setCustomDir] = useState('')

  async function handleInitialize() {
    setState('creating')
    setErrorMsg(null)
    try {
      const response = await fetch('/api/instance/init', { method: 'POST' })
      const payload = (await response.json().catch(() => ({}))) as { created?: boolean; existed?: boolean; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      router.refresh()
    } catch (err) {
      setState('error')
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }

  async function handleUseExisting() {
    const dir = customDir.trim()
    if (!dir) return
    setErrorMsg(null)
    try {
      document.cookie = `agenthub-data-dir=${encodeURIComponent(dir)}; path=/; max-age=${60 * 60 * 24 * 365}`
      router.refresh()
    } catch (err) {
      setState('error')
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <Database className="size-10 text-muted-foreground" />
        <h1 className="text-2xl font-semibold tracking-normal">AgentHub Instance Setup</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {isFirstRun
            ? 'Welcome! Initialize a new AgentHub instance to get started.'
            : 'No instance found. Initialize a new one or point to an existing data directory.'}
        </p>
      </div>

      {errorMsg ? (
        <div className="w-full max-w-md rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {errorMsg}
        </div>
      ) : null}

      <div className="flex w-full max-w-md flex-col gap-4">
        <div className="rounded-md border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-sm">
            <FolderOpen className="size-4 text-muted-foreground" />
            <span className="text-muted-foreground">Data directory</span>
          </div>
          <code className="block rounded bg-muted px-2 py-1 text-xs break-all">{dataDir}</code>
        </div>

        <Button
          onClick={handleInitialize}
          disabled={state === 'creating'}
          className="w-full"
        >
          {state === 'creating' ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Database className="size-4" />
          )}
          Initialize Instance
        </Button>

        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-muted-foreground">or</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <div className="flex items-center gap-2">
          <Input
            value={customDir}
            onChange={(e) => setCustomDir(e.currentTarget.value)}
            placeholder="Enter existing data directory path"
            className="flex-1 text-sm"
          />
          <Button variant="outline" onClick={handleUseExisting} disabled={!customDir.trim()}>
            <FolderOpen className="size-4" />
            Use Existing
          </Button>
        </div>
      </div>
    </main>
  )
}
