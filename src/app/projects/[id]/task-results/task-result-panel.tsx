'use client'

import { useState } from 'react'

import { ConsolePageShell } from '@/components/console-page-shell'
import { evaluateTaskResultReport, parseTaskResultReport } from '@/server/task-result-report'

import {
  buildRunToolEvidence,
  buildSampleTaskContract,
  buildSampleTaskResultReport,
  TaskContractSchema,
  type ProjectTaskSummary,
} from './task-result-helpers'

type TaskResultPanelProps = {
  projectId: string
  projectName: string
  tasks: ProjectTaskSummary[]
}

type EvaluationSnapshot =
  | {
      status: 'idle'
      message: string
      detail?: string
    }
  | {
      status: 'pass' | 'fail'
      message: string
      detail?: string
    }

function serialize(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

function parseJsonText(text: string): unknown {
  return JSON.parse(text) as unknown
}

function safeParseJson(text: string): unknown | null {
  try {
    return parseJsonText(text)
  } catch {
    return null
  }
}

function getDefaultTask(tasks: ProjectTaskSummary[]): ProjectTaskSummary | null {
  return tasks[0] ?? null
}

function getTaskById(tasks: ProjectTaskSummary[], taskId: string): ProjectTaskSummary | null {
  return tasks.find((task) => task.id === taskId) ?? null
}

export function TaskResultPanel({ projectId, projectName, tasks }: TaskResultPanelProps) {
  const defaultTask = getDefaultTask(tasks)
  const [selectedTaskId, setSelectedTaskId] = useState(defaultTask?.id ?? '')
  const [contractText, setContractText] = useState(() =>
    defaultTask ? serialize(buildSampleTaskContract(defaultTask)) : '',
  )
  const [reportText, setReportText] = useState(() =>
    defaultTask ? serialize(buildSampleTaskResultReport(buildSampleTaskContract(defaultTask))) : '',
  )
  const [evaluation, setEvaluation] = useState<EvaluationSnapshot>({
    status: 'idle',
    message: 'Load a task and evaluate its report.',
  })
  const [error, setError] = useState<string | null>(null)

  const selectedTask = getTaskById(tasks, selectedTaskId) ?? defaultTask
  const contractJson = contractText.trim().length > 0 ? safeParseJson(contractText) : null
  const reportJson = reportText.trim().length > 0 ? safeParseJson(reportText) : null
  const contract = TaskContractSchema.safeParse(contractJson)
  const parsedReport = parseTaskResultReport(reportJson)

  const contractDraft = contract.success ? contract.data : null
  const runtimeEvidence = parsedReport ? buildRunToolEvidence(parsedReport) : { fileWrites: [], commands: [] }
  const previewEvaluation =
    contractDraft && parsedReport
      ? evaluateTaskResultReport(contractDraft, parsedReport, runtimeEvidence)
      : null

  const metrics = [
    { label: 'Tasks', value: String(tasks.length), detail: 'Project task inventory' },
    {
      label: 'Selected task',
      value: selectedTask?.status ?? 'none',
      detail: selectedTask?.title ?? 'Pick a task to load a sample report',
    },
    {
      label: 'Acceptance',
      value: String(contractDraft?.acceptanceCriteria?.length ?? 0),
      detail: 'Criteria in the current task contract',
    },
    {
      label: 'Report',
      value: previewEvaluation ? (previewEvaluation.ok ? 'PASS' : 'FAIL') : 'Draft',
      detail: previewEvaluation?.error ?? evaluation.message,
    },
  ]

  function loadTask(taskId: string): void {
    const nextTask = getTaskById(tasks, taskId)
    if (!nextTask) return

    const nextContract = buildSampleTaskContract(nextTask)
    const nextReport = buildSampleTaskResultReport(nextContract)
    setSelectedTaskId(taskId)
    setContractText(serialize(nextContract))
    setReportText(serialize(nextReport))
    setEvaluation({
      status: 'idle',
      message: `Loaded sample data for ${nextTask.title}.`,
    })
    setError(null)
  }

  function evaluate(): void {
    setError(null)

    let parsedContractJson: unknown
    let parsedReportJson: unknown
    try {
      parsedContractJson = parseJsonText(contractText)
    } catch {
      setEvaluation({
        status: 'fail',
        message: 'Task contract JSON is invalid.',
      })
      setError('Unable to parse the task contract JSON.')
      return
    }

    try {
      parsedReportJson = parseJsonText(reportText)
    } catch {
      setEvaluation({
        status: 'fail',
        message: 'Task result report JSON is invalid.',
      })
      setError('Unable to parse the task result report JSON.')
      return
    }

    const contractResult = TaskContractSchema.safeParse(parsedContractJson)
    if (!contractResult.success) {
      setEvaluation({
        status: 'fail',
        message: 'Task contract validation failed.',
        detail: contractResult.error.message,
      })
      setError(contractResult.error.message)
      return
    }

    const reportResult = parseTaskResultReport(parsedReportJson)
    if (!reportResult) {
      setEvaluation({
        status: 'fail',
        message: 'Task result report validation failed.',
      })
      setError('Task result report does not match the expected structure.')
      return
    }

    const nextEvidence = buildRunToolEvidence(reportResult)
    const nextEvaluation = evaluateTaskResultReport(contractResult.data, reportResult, nextEvidence)
    setEvaluation(
      nextEvaluation.ok
        ? {
            status: 'pass',
            message: 'Task result report satisfied the current contract.',
          }
        : {
            status: 'fail',
            message: nextEvaluation.error ?? 'Task result report failed validation.',
          },
    )
  }

  const selectedContractPreview = contractDraft ?? (defaultTask ? buildSampleTaskContract(defaultTask) : null)
  const selectedReportPreview = parsedReport ?? (selectedContractPreview ? buildSampleTaskResultReport(selectedContractPreview) : null)

  return (
    <ConsolePageShell
      eyebrow="Projects"
      title={`${projectName} task result reports`}
      description="Load a task contract, paste a report_task_result payload, and verify the final acceptance evidence against the current project task."
      metrics={metrics}
      actions={[
        { href: `/projects/${encodeURIComponent(projectId)}`, label: 'Back to dashboard', tone: 'primary' },
        { href: `/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Open task board' },
        { href: `/projects/${encodeURIComponent(projectId)}/quality-gate`, label: 'Open quality gate' },
        { href: `/projects/${encodeURIComponent(projectId)}/decision-ledger`, label: 'Open decision ledger' },
        { href: `/api/projects/${encodeURIComponent(projectId)}/tasks`, label: 'Tasks JSON' },
      ]}
      jumpLinks={[
        { href: '#task-picker', label: 'Task picker' },
        { href: '#task-contract', label: 'Task contract' },
        { href: '#task-report', label: 'Task report' },
        { href: '#task-evaluation', label: 'Evaluation' },
      ]}
      chips={['task-result-report', 'acceptance', 'verification', 'evidence']}
      note="This page mirrors the runtime `report_task_result` contract without mutating project state. It is a project-level inspection and validation surface."
    >
      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <section id="task-picker" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task picker</div>
          <div className="mt-2 text-lg font-semibold">Project tasks</div>
          <div className="mt-4 space-y-2">
            {tasks.length > 0 ? (
              tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => loadTask(task.id)}
                  className={`w-full rounded-2xl border px-3 py-3 text-left transition ${
                    task.id === selectedTaskId
                      ? 'border-primary/30 bg-primary/10 text-foreground'
                      : 'border-border/60 bg-background/70 text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <div className="text-sm font-medium">{task.title}</div>
                  <div className="mt-1 text-xs">{task.kind}</div>
                  <div className="mt-1 text-[11px] uppercase tracking-[0.16em]">{task.status}</div>
                </button>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-border/70 px-3 py-4 text-sm text-muted-foreground">
                No tasks are available for this project.
              </div>
            )}
          </div>
        </section>

        <section className="grid gap-4">
          <section id="task-contract" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task contract</div>
                <div className="mt-1 text-lg font-semibold">Acceptance criteria and required evidence</div>
              </div>
              <button
                type="button"
                onClick={() => selectedTask && loadTask(selectedTask.id)}
                className="rounded-full border border-border/70 bg-background/80 px-3 py-1.5 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Reload sample
              </button>
            </div>
            <textarea
              value={contractText}
              onChange={(event) => setContractText(event.target.value)}
              className="mt-4 min-h-[240px] w-full rounded-[18px] border border-border/70 bg-background/80 p-4 font-mono text-xs leading-6 text-foreground outline-none transition focus:border-primary/40"
              spellCheck={false}
            />
            {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
          </section>

          <section id="task-report" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Task result report</div>
            <div className="mt-1 text-lg font-semibold">report_task_result payload</div>
            <textarea
              value={reportText}
              onChange={(event) => setReportText(event.target.value)}
              className="mt-4 min-h-[280px] w-full rounded-[18px] border border-border/70 bg-background/80 p-4 font-mono text-xs leading-6 text-foreground outline-none transition focus:border-primary/40"
              spellCheck={false}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={evaluate}
                className="rounded-full border border-primary/20 bg-primary px-4 py-2 text-sm text-primary-foreground shadow-md shadow-primary/15 transition hover:-translate-y-0.5 hover:brightness-105"
              >
                Evaluate report
              </button>
              <button
                type="button"
                onClick={() => selectedTask && loadTask(selectedTask.id)}
                className="rounded-full border border-border/70 bg-background/80 px-4 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Reset sample
              </button>
            </div>
          </section>

          <section id="task-evaluation" className="rounded-[18px] border border-border/60 bg-background/70 p-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Evaluation</div>
            <div className="mt-2 text-lg font-semibold">
              {evaluation.status === 'pass' ? 'PASS' : evaluation.status === 'fail' ? 'FAIL' : 'Ready to evaluate'}
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{evaluation.message}</p>
            {evaluation.detail ? (
              <div className="mt-3 rounded-2xl border border-border/60 bg-background/70 px-3 py-2 text-xs leading-5 text-muted-foreground">
                {evaluation.detail}
              </div>
            ) : null}

            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <article className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Contract preview</div>
                <pre className="mt-2 overflow-auto rounded-xl bg-muted/40 p-3 text-[11px] leading-6 text-foreground">
                  {selectedContractPreview ? serialize(selectedContractPreview) : 'No contract loaded.'}
                </pre>
              </article>
              <article className="rounded-2xl border border-border/60 bg-background/70 p-3">
                <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Report preview</div>
                <pre className="mt-2 overflow-auto rounded-xl bg-muted/40 p-3 text-[11px] leading-6 text-foreground">
                  {selectedReportPreview ? serialize(selectedReportPreview) : 'No report loaded.'}
                </pre>
              </article>
            </div>
          </section>
        </section>
      </div>
    </ConsolePageShell>
  )
}
