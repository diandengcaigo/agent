import { AlertTriangle, CheckCircle2, Clock3, GitBranch, ShieldCheck } from 'lucide-react'

import { formatRelative } from '../lib/format'
import type { MobileProjectTask, MobileProjectTaskSnapshot, MobileProjectTaskStatus } from '../types'

const STATUS_LABEL: Record<MobileProjectTaskStatus, string> = {
  DRAFT: '草稿',
  READY: '待执行',
  WAITING_DEPENDENCY: '等依赖',
  BLOCKED: '阻塞',
  RUNNING: '执行中',
  REVIEW_REQUIRED: '待审查',
  COMPLETED: '已完成',
  FAILED: '失败',
  CANCELLED: '已取消',
}

const STATUS_TONE: Record<MobileProjectTaskStatus, 'default' | 'accent' | 'orange' | 'green' | 'red'> = {
  DRAFT: 'default',
  READY: 'accent',
  WAITING_DEPENDENCY: 'orange',
  BLOCKED: 'red',
  RUNNING: 'accent',
  REVIEW_REQUIRED: 'orange',
  COMPLETED: 'green',
  FAILED: 'red',
  CANCELLED: 'default',
}

export function ProjectTasksScreen({
  connected,
  snapshot,
  loading,
}: {
  connected: boolean
  snapshot: MobileProjectTaskSnapshot | null
  loading: boolean
}) {
  const tasks = snapshot?.tasks ?? []
  const activeProjects = snapshot?.projects.filter((project) => project.status !== 'COMPLETED') ?? []
  const blocked = tasks.filter((task) => task.status === 'BLOCKED' || task.status === 'FAILED').length
  const review = tasks.filter((task) => task.status === 'REVIEW_REQUIRED').length

  return (
    <section className="list-section">
      <div className="section-heading-row">
        <h2 className="section-title">项目任务</h2>
        {snapshot && <span className="count-pill">{activeProjects.length} 个项目</span>}
      </div>

      {!connected ? (
        <div className="empty-state">连接桌面端后查看项目任务</div>
      ) : !snapshot && loading ? (
        <div className="group-card">
          <TaskSkeleton />
          <TaskSkeleton />
        </div>
      ) : tasks.length === 0 ? (
        <div className="all-clear">
          <CheckCircle2 className="button-icon" aria-hidden="true" />
          暂无项目任务
        </div>
      ) : (
        <>
          <div className="project-task-summary">
            <SummaryTile label="待审查" value={review} tone={review > 0 ? 'orange' : 'green'} />
            <SummaryTile label="阻塞/失败" value={blocked} tone={blocked > 0 ? 'red' : 'green'} />
          </div>
          <div className="card-list">
            {tasks.map((task) => (
              <ProjectTaskCard key={task.id} task={task} />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function ProjectTaskCard({ task }: { task: MobileProjectTask }) {
  const tone = STATUS_TONE[task.status]
  const needsDecision = task.status === 'REVIEW_REQUIRED' || task.status === 'BLOCKED' || task.status === 'FAILED'
  return (
    <article className={`project-task-card tone-${tone}`}>
      <div className="project-task-card-top">
        <span className="project-task-project">
          <GitBranch className="inline-icon" aria-hidden="true" />
          {task.projectName}
        </span>
        <span className={`task-status-pill tone-${tone}`}>{STATUS_LABEL[task.status]}</span>
      </div>
      <h3>{task.title}</h3>
      <div className="project-task-meta">
        <span>{task.role}</span>
        <span>{task.kind}</span>
        <span>
          <Clock3 className="inline-icon" aria-hidden="true" />
          {formatRelative(task.updatedAt)}
        </span>
      </div>
      {needsDecision && (
        <div className="project-task-callout">
          {task.status === 'REVIEW_REQUIRED' ? (
            <ShieldCheck className="button-icon" aria-hidden="true" />
          ) : (
            <AlertTriangle className="button-icon" aria-hidden="true" />
          )}
          桌面端保留执行权，手机端只做观察和关键决策入口。
        </div>
      )}
    </article>
  )
}

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'green' | 'orange' | 'red'
}) {
  return (
    <div className={`task-summary-tile tone-${tone}`}>
      <div className="task-summary-value">{value}</div>
      <div className="task-summary-label">{label}</div>
    </div>
  )
}

function TaskSkeleton() {
  return (
    <div className="row">
      <div className="row-main">
        <div className="skeleton skeleton-line long" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  )
}
