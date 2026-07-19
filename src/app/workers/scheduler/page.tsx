import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getRunnerSchedulerSnapshot } from '@/server/runner-scheduler-service'

export const dynamic = 'force-dynamic'

export default async function WorkerSchedulerPage() {
  const scheduler = await getRunnerSchedulerSnapshot()

  return (
    <main className="min-h-screen overflow-y-auto bg-background">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        <Card className="border-border/70 bg-card shadow-sm">
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <CardTitle className="text-xl">Runner Scheduler</CardTitle>
                <CardDescription className="mt-1">
                  Read-only scheduling projection for capacity, leases, task fit, and next action.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Link href="/workers">
                  <Button variant="outline" size="sm">Worker Console</Button>
                </Link>
                <Link href="/">
                  <Button variant="ghost" size="sm">Back</Button>
                </Link>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <Metric label="Workers" value={scheduler.summary.workers} />
              <Metric label="Online" value={scheduler.summary.online} />
              <Metric label="Busy" value={scheduler.summary.busy} />
              <Metric label="Active leases" value={scheduler.summary.activeLeases} />
              <Metric label="Queued" value={scheduler.summary.queuedTasks} />
              <Metric label="No capacity" value={scheduler.summary.noCapacityTasks} />
            </div>
          </CardHeader>
        </Card>

        <div className="grid gap-4">
          {scheduler.queue.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No schedulable project tasks are currently visible.
              </CardContent>
            </Card>
          ) : (
            scheduler.queue.map((item) => (
              <Card key={item.taskId} className="border-border/70 bg-card shadow-sm">
                <CardHeader className="gap-3">
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription className="mt-1 font-mono text-[11px]">
                        {item.projectId} / {item.taskId}
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{item.status}</Badge>
                      <Badge variant={item.schedulingState === 'ready' ? 'default' : 'outline'}>
                        {item.schedulingState}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {item.requiredCapabilities.map((capability) => (
                      <Badge key={capability} variant="outline" className="text-[10px]">
                        {capability}
                      </Badge>
                    ))}
                  </div>
                </CardHeader>
                <CardContent className="grid gap-3 lg:grid-cols-[1fr_280px]">
                  <div className="overflow-hidden rounded-md border border-border/60">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40 text-left text-[11px] uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 font-normal">Runner</th>
                          <th className="px-3 py-2 font-normal">Fit</th>
                          <th className="px-3 py-2 font-normal">Score</th>
                          <th className="px-3 py-2 font-normal">Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.candidates.map((candidate) => (
                          <tr key={candidate.workerId} className="border-t border-border/40">
                            <td className="px-3 py-2">
                              <div className="font-medium">{candidate.workerName}</div>
                              <div className="text-[11px] text-muted-foreground">{candidate.status}</div>
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant={candidate.fit === 'strong' ? 'default' : 'outline'}>
                                {candidate.fit}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 tabular-nums">{candidate.score}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">{candidate.reasons.join(' ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-sm">
                    <div className="text-[11px] uppercase text-muted-foreground">Next action</div>
                    <div className="mt-1 font-medium">{item.nextAction}</div>
                    <div className="mt-3 text-[11px] text-muted-foreground">
                      Recommended runner: {item.recommendedWorkerId ?? 'none'}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </main>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border/60 bg-muted/20 px-3 py-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  )
}
