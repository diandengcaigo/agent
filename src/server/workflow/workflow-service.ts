/**
 * WorkflowService — Durable Workflow Orchestration
 *
 * POC-3 Durable Workflow support.
 * Manages multi-step workflows with support for pause/resume
 * (waiting for approval), step execution, and compensation/rollback.
 *
 * Workflows are in-memory for now; persistence can be added by
 * plugging in a store (e.g. via the adapter pattern).
 */

import { newId } from '@/server/ids'

// ─── Types ───────────────────────────────────────────────

export type WorkflowStepType = 'action' | 'approval' | 'compensation'

export type WorkflowStepStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'compensated'

export interface WorkflowStep {
  id: string
  type: WorkflowStepType
  status: WorkflowStepStatus
  /** Human-readable label */
  label: string
  /** Input data for this step (what to act on) */
  input: unknown
  /** Output data produced by this step */
  output: unknown
  /** Error message if the step failed */
  error?: string
}

export type WorkflowStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'compensating'
  | 'compensated'

export interface Workflow {
  id: string
  runId: string
  status: WorkflowStatus
  steps: WorkflowStep[]
  createdAt: number
  updatedAt: number
}

export interface WorkflowStepHandler {
  (step: WorkflowStep): Promise<unknown>
}

// ─── WorkflowService ─────────────────────────────────────

export class WorkflowService {
  private readonly workflows = new Map<string, Workflow>()
  private readonly stepHandlers = new Map<string, WorkflowStepHandler>()

  /**
   * Register a handler for a step by its label.
   * The handler receives the step's input and should return the output.
   */
  registerStepHandler(label: string, handler: WorkflowStepHandler): void {
    this.stepHandlers.set(label, handler)
  }

  // ─── Lifecycle ───────────────────────────────────────

  /**
   * Create a new workflow from a run ID and a list of step descriptors.
   * Steps are created in `pending` status.
   */
  createWorkflow(runId: string, steps: Omit<WorkflowStep, 'id' | 'status' | 'output'>[]): Workflow {
    const id = newId('wf')
    const now = Date.now()
    const workflow: Workflow = {
      id,
      runId,
      status: 'pending',
      steps: steps.map((s) => ({
        ...s,
        id: newId('wfs'),
        status: 'pending' as const,
        output: undefined,
      })),
      createdAt: now,
      updatedAt: now,
    }
    this.workflows.set(id, workflow)
    return workflow
  }

  /**
   * Execute a single step by its ID.
   * Looks up the step's label in the registered handlers, runs it,
   * and updates the step's status.
   */
  async executeStep(stepId: string): Promise<WorkflowStep> {
    const workflow = this.findWorkflowByStepId(stepId)
    if (!workflow) {
      throw new Error(`Step not found: ${stepId}`)
    }

    const step = workflow.steps.find((s) => s.id === stepId)
    if (!step) {
      throw new Error(`Step not found in workflow: ${stepId}`)
    }

    if (step.status !== 'pending') {
      throw new Error(
        `Cannot execute step "${step.label}" (${stepId}): status is "${step.status}", expected "pending"`,
      )
    }

    const handler = this.stepHandlers.get(step.label)
    if (!handler) {
      throw new Error(`No handler registered for step label "${step.label}"`)
    }

    // For approval-type steps, the handler is optional (approval is external)
    step.status = 'running'
    workflow.status = 'running'
    workflow.updatedAt = Date.now()

    try {
      step.output = await handler(step)
      step.status = 'completed'
    } catch (err) {
      step.status = 'failed'
      step.error = err instanceof Error ? err.message : String(err)
      workflow.status = 'failed'
    }

    workflow.updatedAt = Date.now()

    // If all steps are completed, mark the workflow as completed
    if (workflow.steps.every((s) => s.status === 'completed')) {
      workflow.status = 'completed'
    }

    return step
  }

  /**
   * Pause a workflow — typically because it reached an approval step
   * and is waiting for human intervention.
   */
  pauseWorkflow(workflowId: string): Workflow {
    const workflow = this.getWorkflow(workflowId)
    if (workflow.status !== 'running' && workflow.status !== 'pending') {
      throw new Error(
        `Cannot pause workflow "${workflowId}": status is "${workflow.status}"`,
      )
    }
    workflow.status = 'paused'
    workflow.updatedAt = Date.now()
    return workflow
  }

  /**
   * Resume a paused workflow.
   */
  resumeWorkflow(workflowId: string): Workflow {
    const workflow = this.getWorkflow(workflowId)
    if (workflow.status !== 'paused') {
      throw new Error(
        `Cannot resume workflow "${workflowId}": status is "${workflow.status}"`,
      )
    }
    workflow.status = 'running'
    workflow.updatedAt = Date.now()
    return workflow
  }

  /**
   * Compensate (roll back) a workflow.
   *
   * Walks completed steps in reverse order and runs their compensation
   * handlers.  Steps are marked `compensated`.  The workflow ends up
   * in `compensated` status.
   */
  async compensate(workflowId: string): Promise<Workflow> {
    const workflow = this.getWorkflow(workflowId)
    workflow.status = 'compensating'
    workflow.updatedAt = Date.now()

    const completedSteps = workflow.steps.filter(
      (s) => s.status === 'completed' || s.status === 'compensated',
    )

    for (const step of completedSteps.reverse()) {
      const compensationLabel = `compensate:${step.label}`
      const handler = this.stepHandlers.get(compensationLabel)

      if (handler) {
        try {
          await handler(step)
        } catch (err) {
          // Log but continue compensation — best-effort rollback
          console.warn(
            `Compensation handler failed for step "${step.label}" (${step.id}):`,
            err,
          )
        }
      }

      step.status = 'compensated'
    }

    workflow.status = 'compensated'
    workflow.updatedAt = Date.now()
    return workflow
  }

  /**
   * Get the current status and full state of a workflow.
   */
  getStatus(workflowId: string): Workflow {
    return this.getWorkflow(workflowId)
  }

  // ─── Internals ────────────────────────────────────────

  private getWorkflow(workflowId: string): Workflow {
    const workflow = this.workflows.get(workflowId)
    if (!workflow) {
      throw new Error(`Workflow not found: ${workflowId}`)
    }
    return workflow
  }

  private findWorkflowByStepId(stepId: string): Workflow | undefined {
    for (const workflow of this.workflows.values()) {
      if (workflow.steps.some((s) => s.id === stepId)) {
        return workflow
      }
    }
    return undefined
  }
}
