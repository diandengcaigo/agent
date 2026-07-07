import { notFound } from 'next/navigation'
import { ProjectWorkspaceShell } from '@/components/project-workspace-shell'
import { ProjectRecoveryPanel } from '@/components/project-recovery-panel'
import { getProjectWorkspaceHeader, listProjectWorkspaceApprovals, listProjectWorkspaceTasks } from '@/server/project-workspace'
import { listProjectEventOutbox } from '@/server/paac-event-service'
import {
  getProjectRecoverySnapshot,
  listProjectRecoveryCheckpoints,
  listProjectRecoveryDecisions,
} from '@/server/project-recovery-service'

export const dynamic = 'force-dynamic'

export default async function ProjectRecoveryPage({
  params,
}: {
  params: Promise<{ projectId: string }>
}) {
  const { projectId } = await params
  const header = await getProjectWorkspaceHeader(projectId)
  if (!header) notFound()

  const [tasks, approvals, outboxRows, snapshot, checkpoints, decisions] = await Promise.all([
    listProjectWorkspaceTasks(projectId),
    listProjectWorkspaceApprovals(projectId),
    listProjectEventOutbox(projectId, 100),
    getProjectRecoverySnapshot(projectId),
    listProjectRecoveryCheckpoints(projectId),
    listProjectRecoveryDecisions(projectId),
  ])

  const expiredLeases = tasks.filter(
    (task) => task.status === 'RUNNING' && task.leaseExpiresAt !== null && task.leaseExpiresAt < snapshot.generatedAt,
  )
  const pendingApprovals = approvals.filter((approval) => approval.status === 'REQUESTED')
  const failedTasks = tasks.filter((task) => task.status === 'FAILED')

  return (
    <ProjectWorkspaceShell header={header} activeSection="recovery">
      <ProjectRecoveryPanel
        projectId={projectId}
        snapshot={snapshot}
        checkpoints={checkpoints}
        decisions={decisions}
        expiredLeaseTasks={expiredLeases}
        failedTasks={failedTasks}
        pendingApprovals={pendingApprovals}
        outboxRows={outboxRows}
      />
    </ProjectWorkspaceShell>
  )
}
