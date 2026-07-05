'use client'

import { Database, FolderOpen, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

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
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  async function handleInitialize() {
    if (mountedRef.current) {
      setState('creating')
      setErrorMsg(null)
    }
    try {
      const response = await fetch('/api/instance/init', { method: 'POST' })
      const payload = (await response.json().catch(() => ({}))) as { created?: boolean; existed?: boolean; error?: string }
      if (!response.ok) throw new Error(payload.error ?? response.statusText)
      if (!mountedRef.current) return
      router.refresh()
    } catch (err) {
      if (!mountedRef.current) return
      setState('error')
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }

  async function handleUseExisting() {
    const dir = customDir.trim()
    if (!dir) return
    if (mountedRef.current) {
      setErrorMsg(null)
    }
    try {
      document.cookie = `agenthub-data-dir=${encodeURIComponent(dir)}; path=/; max-age=${60 * 60 * 24 * 365}`
      if (!mountedRef.current) return
      router.refresh()
    } catch (err) {
      if (!mountedRef.current) return
      setState('error')
      setErrorMsg(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-6">
      <section className="surface-panel-strong w-full max-w-5xl overflow-hidden rounded-[34px] p-5 md:p-6">
        <div className="grid gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/80 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.24em] text-primary shadow-sm">
              Instance setup
            </div>
            <div className="space-y-3">
              <div className="flex size-14 items-center justify-center rounded-[1.4rem] border border-border/70 bg-background/80 shadow-sm">
                <Database className="size-6 text-muted-foreground" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">准备一个新的 AgentHub 实例</h1>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground sm:text-[15px]">
                {isFirstRun
                  ? '初始化一个新实例，开始你的多 Agent 工作台。'
                  : '未发现实例。你可以新建一个，或者绑定已有的数据目录继续使用。'}
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-[22px] border border-border/70 bg-background/80 px-4 py-3 shadow-sm">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Safe default</div>
                <div className="mt-1 text-sm font-medium">Start sandboxed</div>
                <div className="mt-1 text-xs text-muted-foreground">默认不碰真实代码。</div>
              </div>
              <div className="rounded-[22px] border border-border/70 bg-background/80 px-4 py-3 shadow-sm">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Data path</div>
                <div className="mt-1 text-sm font-medium">Local storage</div>
                <div className="mt-1 text-xs text-muted-foreground">SQLite + workspace files。</div>
              </div>
              <div className="rounded-[22px] border border-border/70 bg-background/80 px-4 py-3 shadow-sm">
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Next move</div>
                <div className="mt-1 text-sm font-medium">Create or attach</div>
                <div className="mt-1 text-xs text-muted-foreground">初始化或接入既有目录。</div>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-[30px] border border-border/70 bg-background/80 p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Data directory</div>
                <code className="mt-2 block break-all rounded-[20px] border border-border/70 bg-background/80 px-3 py-2 text-xs leading-5 shadow-sm">
                  {dataDir}
                </code>
              </div>
              <div className="rounded-[20px] border border-border/70 bg-background/80 px-3 py-2 text-right shadow-sm">
                <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Status</div>
                <div className="mt-1 text-sm font-medium">
                  {state === 'creating' ? 'Creating' : state === 'error' ? 'Needs attention' : 'Ready'}
                </div>
              </div>
            </div>

            {errorMsg ? (
              <div className="rounded-2xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {errorMsg}
              </div>
            ) : null}

            <div className="space-y-3">
              <Button onClick={handleInitialize} disabled={state === 'creating'} className="w-full rounded-[20px] shadow-sm">
                {state === 'creating' ? <Loader2 className="size-4 animate-spin" /> : <Database className="size-4" />}
                Initialize Instance
              </Button>

              <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-border" />
                <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">or attach existing</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="flex items-center gap-2">
                <Input
                  value={customDir}
                  onChange={(e) => setCustomDir(e.currentTarget.value)}
                  placeholder="Enter existing data directory path"
                  className="flex-1 text-sm"
                />
                <Button variant="outline" onClick={handleUseExisting} disabled={!customDir.trim()} className="rounded-[20px] shadow-sm">
                  <FolderOpen className="size-4" />
                  Use Existing
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
