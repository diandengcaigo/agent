'use client'

import { CheckCircle2, Loader2, Plus, RefreshCw, ShieldAlert, TimerReset } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { ProjectTaskRow } from '@/db/schema'

const STATUS_TONE: Record<ProjectTaskRow['status'], 'default' | 'secondary' | 'outline'> = {
  DRAFT: 'outline',
  READY: 'default',
  WAITING_DEPENDENCY: 'outline',
  BLOCKED: 'outline',
  RUNNING: 'secondary',
  REVIEW_REQUIRED: 'secondary',
  COMPLETED: 'secondary',
  FAILED: 'outline',
  CANCELLED: 'outline',
}

export function ProjectTasksPanel({
  projectId,
  tasks,
}: {
  projectId: string
  tasks: ProjectTaskRow[]
}) {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [kind, setKind] = useState('implementation')
  const [dependsOn, setDependsOn] = useState('')
  const [leaseOwner, setLeaseOwner] = useState('operator')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(0)

  const readyCount = useMemo(() => tasks.filter((task) => task.status === 'READY').length, [tasks])
  const blockedCount = useMemo(() => tasks.filter((task) => task.status === 'WAITING_DEPENDENCY').length, [tasks])
  const runningCount = useMemo(() => tasks.filter((task) => task.status === 'RUNNING').length, [tasks])

  useEffect(() => {
    setNow(Date.now())
  }, [])

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('create')
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          kind: kind.trim() || 'implementation',
          dependsOnTaskIds: splitList(dependsOn),
        }),
      })
      const body = (await response.json().catch(() => ({}))) as TaskActionResponse
      if (!response.ok) throw new Error(readTaskActionError(body, response.statusText))
      setTitle('')
      setDescription('')
      setDependsOn('')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function claimTask() {
    setBusy('claim')
    setError(null)
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/tasks/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaseOwner, leaseMs: 15 * 60_000 }),
      })
      const body = (await response.json().catch(() => ({}))) as TaskActionResponse
      if (!response.ok && response.status !== 204) throw new Error(readTaskActionError(body, response.statusText))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function completeTask(task: ProjectTaskRow) {
    setBusy(`complete-${task.id}`)
    setError(null)
    try {
      const response = await fetch(`/api/project-tasks/${encodeURIComponent(task.id)}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedVersion: task.version }),
      })
      const body = (await response.json().catch(() => ({}))) as TaskActionResponse
      if (!response.ok) throw new Error(readTaskActionError(body, response.statusText))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="size-4 text-primary" />
            Create task
          </CardTitle>
          <CardDescription>任务会先落到 project_tasks，再按依赖关系自动进入 WAITING/READY。</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={(event) => void createTask(event)}>
            <label className="grid gap-1 text-sm font-medium">
              Title
              <Input value={title} onChange={(event) => setTitle(event.currentTarget.value)} placeholder="Task title" />
            </label>
            <label className="grid gap-1 text-sm font-medium">
              Description
              <Textarea value={description} onChange={(event) => setDescription(event.currentTarget.value)} placeholder="Task description" className="min-h-24" />
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-sm font-medium">
                Kind
                <Input value={kind} onChange={(event) => setKind(event.currentTarget.value)} placeholder="implementation" />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Depends on task ids
                <Input value={dependsOn} onChange={(event) => setDependsOn(event.currentTarget.value)} placeholder="task_1, task_2" />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" disabled={busy === 'create'}>
                {busy === 'create' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                Create
              </Button>
              <Button type="button" variant="outline" onClick={() => void claimTask()} disabled={busy === 'claim'}>
                {busy === 'claim' ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                Claim ready task
              </Button>
            </div>
            <label className="grid gap-1 text-sm font-medium">
              Lease owner
              <Input value={leaseOwner} onChange={(event) => setLeaseOwner(event.currentTarget.value)} />
            </label>
            {error ? <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div> : null}
          </form>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-card/95 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TimerReset className="size-4 text-primary" />
            Task DAG
          </CardTitle>
          <CardDescription>
            {readyCount} ready · {blockedCount} waiting on dependency · {runningCount} running
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {tasks.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No tasks yet.
            </div>
          ) : (
            tasks.map((task) => (
              <div key={task.id} className="rounded-xl border bg-background p-3">
                <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-medium">{task.title}</h3>
                      <Badge variant={STATUS_TONE[task.status]}>{task.status}</Badge>
                      <Badge variant="outline">{task.kind}</Badge>
                    </div>
                    {task.description ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{task.description}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground">
                      version v{task.version} · lease {task.leaseOwner ?? 'none'} · expires {formatTime(task.leaseExpiresAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {task.status === 'RUNNING' ? (
                      <Button type="button" variant="outline" size="sm" onClick={() => void completeTask(task)} disabled={busy === `complete-${task.id}`}>
                        {busy === `complete-${task.id}` ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                        Complete
                      </Button>
                    ) : null}
                    {task.status === 'WAITING_DEPENDENCY' ? <Badge variant="outline">blocked by DAG</Badge> : null}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <span>created {formatTime(task.createdAt)}</span>
                  <span>updated {formatTime(task.updatedAt)}</span>
                  <span>completed {formatTime(task.completedAt)}</span>
                </div>
                {task.leaseExpiresAt && task.leaseExpiresAt < now && task.status === 'RUNNING' ? (
                  <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <ShieldAlert className="mr-2 inline size-3.5" />
                    Lease has expired and should be recovered.
                  </div>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

type TaskActionResponse = {
  error?: string | { message?: string; code?: string }
}

function readTaskActionError(body: TaskActionResponse, fallback: string): string {
  if (typeof body.error === 'string') return body.error
  return body.error?.message ?? body.error?.code ?? fallback
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function formatTime(value: number | null): string {
  if (!value) return 'n/a'
  return new Date(value).toLocaleString()
}
