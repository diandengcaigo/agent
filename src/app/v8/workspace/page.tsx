import Link from 'next/link'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getV8FeatureFlags } from '@/config/v8-features'
import { listProjectWorkspaceItems } from '@/server/project-workspace'
import { getWorkspaceViewModel } from '@/server/v8/workspace'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../v8-ui'

export const dynamic = 'force-dynamic'

type WorkspaceSearchParams = {
  orgId?: string
  projectId?: string
  role?: string
}

export default async function V8WorkspacePage({
  searchParams,
}: {
  searchParams?: Promise<WorkspaceSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const featureFlags = getV8FeatureFlags()
  const projects = await listProjectWorkspaceItems()
  const organizations = Array.from(new Set(projects.map((item) => item.project.ownerId)))
  const selectedOrgId = params.orgId?.trim() || organizations[0] || projects[0]?.project.ownerId || 'local-user'
  const scopedProjects = projects.filter((item) => item.project.ownerId === selectedOrgId)
  const selectedProjectId = params.projectId?.trim() || scopedProjects[0]?.project.id || projects[0]?.project.id || null
  const role = normalizeRole(params.role)
  const workspace = featureFlags.workspaceEnabled
    ? await getWorkspaceViewModel({
        organizationId: selectedOrgId,
        projectId: selectedProjectId,
        role,
      })
    : null

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP7"
        title="Human-agent workspace"
        titleAccent="first POC"
        summary="The workspace composes the live project runtime into a single operator surface for project context, task execution, approvals, artifacts, recovery, and timeline evidence."
        primaryHref="/v8/docs"
        primaryLabel="Open V8 docs hub"
        secondaryHref="/v8/capabilities"
        secondaryLabel="Open work package atlas"
        metrics={[
          { label: 'Projects', value: String(scopedProjects.length), hint: 'org-scoped' },
          { label: 'Tasks', value: String(workspace?.summary.taskCount ?? scopedProjects.reduce((sum, item) => sum + item.taskCount, 0)), hint: 'execution graph' },
          { label: 'Approvals', value: String(workspace?.summary.approvalCount ?? scopedProjects.reduce((sum, item) => sum + item.pendingApprovalCount, 0)), hint: 'review queue' },
        ]}
        sideTitle="Workspace scope"
        sideItems={[
          `Org: ${selectedOrgId}`,
          `Project: ${selectedProjectId ?? 'none'}`,
          `Role: ${role}`,
        ]}
        sideStats={[
          { label: 'Route', value: '/v8/workspace', hint: 'unified workspace' },
          { label: 'Feature', value: featureFlags.workspaceEnabled ? 'on' : 'off', hint: 'default-off gate' },
          { label: 'Mode', value: workspace ? 'composed' : 'locked', hint: 'read-only first POC' },
        ]}
      />

      {!featureFlags.workspaceEnabled ? (
        <V8SectionPanel kicker="Gate" title="Workspace route is locked" summary="The First POC stays behind a default-off gate until the operator explicitly enables the workspace feature flags.">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Workspace capability disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                This page is intentionally kept as a controlled unavailable surface rather than a released feature.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {[
                  ['v8.workspace.enabled', featureFlags.workspaceEnabled],
                  ['v8.workspace.approvals', featureFlags.workspaceApprovals],
                  ['v8.workspace.artifacts', featureFlags.workspaceArtifacts],
                  ['v8.workspace.recovery', featureFlags.workspaceRecovery],
                  ['v8.workspace.timeline', featureFlags.workspaceTimeline],
                ].map(([label, enabled]) => (
                  <div key={label as string} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                    <div className="mt-1 text-sm font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </V8SectionPanel>
      ) : workspace ? (
        <>
          <V8SectionPanel kicker="Project Context" title="Project, goal, and human-agent ownership" summary="The workspace collapses the selected org/project into one evidence-backed control surface.">
            <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
              <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Selected project</div>
                <div className="mt-2 text-2xl font-semibold text-white">{workspace.projectContext?.project.name ?? 'No project selected'}</div>
                <p className="mt-3 text-sm leading-6 text-slate-300">{workspace.projectContext?.project.goal ?? 'Select a project scope to inspect workspace context.'}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <MiniStat label="Status" value={workspace.projectContext?.project.status ?? 'n/a'} detail={`v${workspace.projectContext?.project.version ?? 0}`} />
                  <MiniStat label="Owner" value={workspace.projectContext?.project.ownerId ?? selectedOrgId} detail="organization scope" />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/projects" className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
                    Open projects
                  </Link>
                  {workspace.projectContext?.project.id ? (
                    <Link href={`/projects/${workspace.projectContext.project.id}`} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10">
                      Open project
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card className="border-white/10 bg-white/5 text-slate-50">
                  <CardHeader className="space-y-2">
                    <CardTitle className="text-lg">Human and agent assignment</CardTitle>
                    <CardDescription className="text-slate-300">The workspace shows who owns the project and which agents are tied to the current conversation.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-slate-300">
                    <InfoRow label="Conversation" value={workspace.projectContext?.conversationTitle ?? 'none'} />
                    <InfoRow label="Human owner" value={workspace.projectContext?.project.ownerId ?? selectedOrgId} />
                    <InfoRow label="Agent assignees" value={workspace.projectContext?.agentNames.join(', ') || 'none'} />
                  </CardContent>
                </Card>

                <Card className="border-white/10 bg-white/5 text-slate-50">
                  <CardHeader className="space-y-2">
                    <CardTitle className="text-lg">Org-scoped project list</CardTitle>
                    <CardDescription className="text-slate-300">The workspace can pivot across the selected organization without mixing other org data.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 text-sm text-slate-300">
                    {workspace.projectOptions.slice(0, 4).map((project) => (
                      <Link key={project.id} href={`/v8/workspace?orgId=${encodeURIComponent(selectedOrgId)}&projectId=${encodeURIComponent(project.id)}&role=${role}`} className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 transition hover:bg-white/10">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <div className="font-semibold text-white">{project.name}</div>
                            <div className="text-xs uppercase tracking-[0.2em] text-slate-400">{project.status}</div>
                          </div>
                          <Badge variant="outline" className="border-white/15 text-slate-200">
                            v{project.version}
                          </Badge>
                        </div>
                      </Link>
                    ))}
                  </CardContent>
                </Card>
              </div>
            </div>
          </V8SectionPanel>

          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel kicker="Tasks" title="Tasks & Agent Execution" summary="Task status, dependencies, and assignees stay visible in the same workspace lane.">
              {workspace.featureFlags.enabled ? (
                <div className="grid gap-3">
                  {workspace.tasks.map((item) => (
                    <TaskCard key={item.task.id} item={item} />
                  ))}
                  {workspace.tasks.length === 0 ? <EmptyState text="No tasks are currently attached to this project." /> : null}
                </div>
              ) : (
                <WorkspaceLaneLocked label="Tasks & Agent Execution" />
              )}
            </V8SectionPanel>

            <V8SectionPanel kicker="Approvals" title="Approval Queue" summary="Pending approvals are rendered in the same view, with role-aware action visibility.">
              {workspace.featureFlags.approvals ? (
                <div className="grid gap-3">
                  {workspace.approvals.map((item) => (
                    <ApprovalCard key={item.approval.id} item={item} canAct={workspace.permissions.canReview} />
                  ))}
                  {workspace.approvals.length === 0 ? <EmptyState text="No approvals are currently pending for this project." /> : null}
                </div>
              ) : (
                <WorkspaceLaneLocked label="Approval Queue" />
              )}
            </V8SectionPanel>
          </div>

          <div className="grid gap-8 xl:grid-cols-2">
            <V8SectionPanel kicker="Artifacts" title="Artifacts & Review" summary="Artifact preview and review links remain direct, but the workspace keeps the operator context around them.">
              {workspace.featureFlags.artifacts ? (
                <div className="grid gap-3">
                  {workspace.artifacts.map((item) => (
                    <ArtifactCard key={item.artifact.id} item={item} />
                  ))}
                  {workspace.artifacts.length === 0 ? <EmptyState text="No artifacts were found for the selected project." /> : null}
                </div>
              ) : (
                <WorkspaceLaneLocked label="Artifacts & Review" />
              )}
            </V8SectionPanel>

            <V8SectionPanel kicker="Recovery" title="Recovery & Timeline" summary="The recovery snapshot, checkpoints, decisions, and audit trail share one timeline.">
              {workspace.featureFlags.recovery || workspace.featureFlags.timeline ? (
                <div className="grid gap-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <MiniStat label="Checkpoints" value={String(workspace.recovery.checkpoints.length)} detail="recovery boundary" />
                    <MiniStat label="Decisions" value={String(workspace.recovery.decisions.length)} detail="rollback / retry" />
                    <MiniStat label="Failed tasks" value={String(workspace.recovery.failedTaskIds.length)} detail="recovery candidates" />
                    <MiniStat label="Pending approvals" value={String(workspace.recovery.pendingApprovalIds.length)} detail="gate blockers" />
                  </div>

                  <div className="grid gap-3">
                    <TimelineGroup title="Recovery checkpoints">
                      {workspace.recovery.checkpoints.map((entry) => (
                        <TimelineRow key={entry.checkpoint.id} title={entry.checkpoint.label} detail={entry.checkpoint.summary ?? 'Recovery checkpoint captured.'} badge="checkpoint" />
                      ))}
                    </TimelineGroup>
                    <TimelineGroup title="Recovery decisions">
                      {workspace.recovery.decisions.map((entry) => (
                        <TimelineRow key={entry.decision.id} title={entry.decision.action} detail={entry.decision.payloadSummary} badge={entry.decision.status} />
                      ))}
                    </TimelineGroup>
                    <TimelineGroup title="Unified timeline">
                      {workspace.timeline.map((entry) => (
                        <Link key={entry.id} href={entry.sourceHref} className="rounded-2xl border border-white/10 bg-black/20 p-4 transition hover:bg-white/10">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{entry.kind}</div>
                              <div className="mt-1 text-base font-semibold text-white">{entry.title}</div>
                            </div>
                            <Badge variant="outline" className={timelineBadgeClass(entry.tone)}>
                              {entry.tone}
                            </Badge>
                          </div>
                          <p className="mt-3 text-sm leading-6 text-slate-300">{entry.detail}</p>
                        </Link>
                      ))}
                      {workspace.timeline.length === 0 ? <EmptyState text="No recovery or audit timeline entries are available yet." /> : null}
                    </TimelineGroup>
                  </div>
                </div>
              ) : (
                <WorkspaceLaneLocked label="Recovery & Timeline" />
              )}
            </V8SectionPanel>
          </div>

          <V8SectionPanel kicker="Flags" title="Feature flags" summary="The workspace keeps every capability behind default-off flags until the operator enables the POC." >
            <div className="grid gap-3 md:grid-cols-5">
              {[
                ['v8.workspace.enabled', workspace.featureFlags.enabled],
                ['v8.workspace.approvals', workspace.featureFlags.approvals],
                ['v8.workspace.artifacts', workspace.featureFlags.artifacts],
                ['v8.workspace.recovery', workspace.featureFlags.recovery],
                ['v8.workspace.timeline', workspace.featureFlags.timeline],
              ].map(([label, enabled]) => (
                <div key={label as string} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                  <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                  <div className="mt-2 text-lg font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                </div>
              ))}
            </div>
          </V8SectionPanel>
        </>
      ) : (
        <V8SectionPanel kicker="Workspace" title="No project selected" summary="The workspace is enabled, but there is no org-scoped project context to render yet.">
          <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
            <p className="text-sm leading-6 text-slate-300">Create or seed a project to render the unified workspace surface.</p>
          </div>
        </V8SectionPanel>
      )}
    </V8Shell>
  )
}

function normalizeRole(value?: string): 'viewer' | 'member' | 'admin' | 'owner' {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') {
    return value
  }
  return 'member'
}

function WorkspaceLaneLocked({ label }: { label: string }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5 text-slate-300">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <p className="mt-3 text-sm leading-6">This lane is behind a default-off POC flag.</p>
    </div>
  )
}

function TaskCard({ item }: { item: import('@/server/v8/workspace').WorkspaceTaskSummary }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.task.kind} · {item.task.role}</div>
          <h3 className="mt-1 text-base font-semibold text-white">{item.task.title}</h3>
        </div>
        <Badge variant="outline" className={taskBadgeClass(item.task.status)}>
          {item.task.status}
        </Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{item.task.description ?? 'No task description provided.'}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <InfoRow label="Assignee" value={item.assigneeName ?? 'none'} />
        <InfoRow label="Dependencies" value={item.dependencyTitles.join(', ') || 'none'} />
        <InfoRow label="Acceptance" value={String(item.acceptanceCriteriaCount)} />
        <InfoRow label="Expected artifacts" value={String(item.expectedArtifactsCount)} />
      </div>
      {item.blockedBy.length > 0 ? <p className="mt-3 text-sm text-amber-200">Blocked by {item.blockedBy.join(', ')}</p> : null}
    </div>
  )
}

function ApprovalCard({ item, canAct }: { item: import('@/server/v8/workspace').WorkspaceApprovalSummary; canAct: boolean }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.taskTitle ?? 'project approval'}</div>
          <div className="mt-1 text-base font-semibold text-white">{item.requestSummary}</div>
        </div>
        <Badge variant="outline" className={approvalBadgeClass(item.approval.status)}>
          {item.approval.status}
        </Badge>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <InfoRow label="Risk" value={item.approval.riskLevel} />
        <InfoRow label="Resolved by" value={item.approval.resolvedBy ?? 'pending'} />
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-300">
        {item.approval.decisionReason ?? (canAct ? 'Visible to operators with review permission.' : 'Read-only to viewer roles.')}
      </p>
    </div>
  )
}

function ArtifactCard({ item }: { item: import('@/server/v8/workspace').WorkspaceArtifactSummary }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.artifact.type}</div>
          <div className="mt-1 text-base font-semibold text-white">{item.artifact.title}</div>
        </div>
        <Badge variant="outline" className="border-white/15 text-slate-200">
          v{item.artifact.version}
        </Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-300">Created by {item.artifact.createdByAgentId}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={item.previewHref} className="rounded-full border border-sky-300/30 bg-sky-300/12 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/18">
          Preview
        </Link>
        <Link href={item.reviewHref} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10">
          Review
        </Link>
      </div>
    </div>
  )
}

function TimelineGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{title}</div>
      <div className="mt-3 grid gap-3">{children}</div>
    </div>
  )
}

function TimelineRow({ title, detail, badge }: { title: string; detail: string; badge: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{badge}</div>
          <div className="mt-1 text-base font-semibold text-white">{title}</div>
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-300">{detail}</p>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[1rem] border border-white/10 bg-black/20 px-4 py-3">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="text-sm font-medium text-white">{value}</div>
    </div>
  )
}

function MiniStat({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-white/5 p-4">
      <div className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
      <div className="mt-1 text-sm text-slate-300">{detail}</div>
    </div>
  )
}

function taskBadgeClass(status: string) {
  if (status === 'COMPLETED') return 'border-emerald-400/25 text-emerald-200'
  if (status === 'FAILED') return 'border-rose-400/25 text-rose-200'
  if (status === 'WAITING_DEPENDENCY' || status === 'BLOCKED') return 'border-amber-400/25 text-amber-200'
  return 'border-sky-400/25 text-sky-200'
}

function approvalBadgeClass(status: string) {
  if (status === 'APPROVED' || status === 'EXECUTED') return 'border-emerald-400/25 text-emerald-200'
  if (status === 'REJECTED' || status === 'CANCELLED') return 'border-rose-400/25 text-rose-200'
  if (status === 'EXPIRED') return 'border-amber-400/25 text-amber-200'
  return 'border-sky-400/25 text-sky-200'
}

function timelineBadgeClass(tone: 'neutral' | 'positive' | 'warning' | 'danger') {
  if (tone === 'positive') return 'border-emerald-400/25 text-emerald-200'
  if (tone === 'warning') return 'border-amber-400/25 text-amber-200'
  if (tone === 'danger') return 'border-rose-400/25 text-rose-200'
  return 'border-slate-400/25 text-slate-200'
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed border-white/10 bg-black/10 px-4 py-5 text-sm text-slate-300">{text}</div>
}
