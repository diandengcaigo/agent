/**
 * Workflow3Adapter — Workflow 3.0 orchestration interface.
 *
 * V6 POC Sprint 1: Workflow 3.0.
 * A lightweight workflow engine with step execution, compensation,
 * and status tracking. Ships with Local and Temporal implementations.
 */

// ─── Types ─────────────────────────────────────────────────

export type WorkflowStatus = 'pending' | 'running' | 'completed' | 'failed' | 'compensating' | 'compensated'

export interface WorkflowStep {
  id: string
  label: string
  handler?: (input?: Record<string, unknown>) => Promise<Record<string, unknown>>
  compensation?: () => Promise<void>
  input?: Record<string, unknown>
  output?: Record<string, unknown>
  status: 'pending' | 'running' | 'completed' | 'failed' | 'compensated'
}

export interface Workflow3Instance {
  id: string
  name: string
  steps: WorkflowStep[]
  status: WorkflowStatus
  createdAt: string
  updatedAt: string
  error?: string
}

// ─── Adapter interface ────────────────────────────────────

export interface Workflow3Adapter {
  /** Start a new workflow with the given name and steps */
  startWorkflow(name: string, steps: Omit<WorkflowStep, 'id' | 'status'>[]): Promise<Workflow3Instance>

  /** Execute a specific step by ID */
  executeStep(stepId: string): Promise<WorkflowStep>

  /** Compensate (roll back) a completed or failed workflow */
  compensate(workflowId: string): Promise<Workflow3Instance>

  /** Get the current status and full state of a workflow */
  getStatus(workflowId: string): Promise<Workflow3Instance>
}

// ─── Local adapter ────────────────────────────────────────

let stepCounter = 0
function nextStepId(): string {
  stepCounter++
  return `step-${stepCounter}`
}

export class LocalWorkflow3Adapter implements Workflow3Adapter {
  readonly name = 'local-3'

  private readonly workflows = new Map<string, Workflow3Instance>()

  async startWorkflow(
    name: string,
    steps: Omit<WorkflowStep, 'id' | 'status'>[],
  ): Promise<Workflow3Instance> {
    const id = `wf3-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const now = new Date().toISOString()

    const workflow: Workflow3Instance = {
      id,
      name,
      steps: steps.map((s) => ({
        ...s,
        id: nextStepId(),
        status: 'pending' as const,
      })),
      status: 'running',
      createdAt: now,
      updatedAt: now,
    }

    this.workflows.set(id, workflow)

    // Execute steps sequentially
    try {
      for (const step of workflow.steps) {
        step.status = 'running'
        if (step.handler) {
          step.output = await step.handler(step.input)
        }
        step.status = 'completed'
        workflow.updatedAt = new Date().toISOString()
      }
      workflow.status = 'completed'
      workflow.updatedAt = new Date().toISOString()
    } catch (err) {
      workflow.status = 'failed'
      workflow.error = err instanceof Error ? err.message : String(err)
      workflow.updatedAt = new Date().toISOString()
    }

    return workflow
  }

  async executeStep(stepId: string): Promise<WorkflowStep> {
    for (const wf of this.workflows.values()) {
      const step = wf.steps.find((s) => s.id === stepId)
      if (step) {
        if (step.handler) {
          step.status = 'running'
          step.output = await step.handler(step.input)
        }
        step.status = 'completed'
        return step
      }
    }
    throw new Error(`Step not found: ${stepId}`)
  }

  async compensate(workflowId: string): Promise<Workflow3Instance> {
    const wf = this.workflows.get(workflowId)
    if (!wf) {
      throw new Error(`Workflow not found: ${workflowId}`)
    }

    wf.status = 'compensating'
    wf.updatedAt = new Date().toISOString()

    // Run compensations in reverse order
    try {
      for (let i = wf.steps.length - 1; i >= 0; i--) {
        const step = wf.steps[i]
        if (step.compensation) {
          await step.compensation()
        }
        step.status = 'compensated'
      }
      wf.status = 'compensated'
    } catch (err) {
      wf.error = err instanceof Error ? err.message : String(err)
    }
    wf.updatedAt = new Date().toISOString()

    return wf
  }

  async getStatus(workflowId: string): Promise<Workflow3Instance> {
    const wf = this.workflows.get(workflowId)
    if (!wf) {
      throw new Error(`Workflow not found: ${workflowId}`)
    }
    return wf
  }
}

// ─── Temporal adapter (stub) ──────────────────────────────

export class TemporalWorkflow3Adapter implements Workflow3Adapter {
  readonly name = 'temporal-3'

  async startWorkflow(
    _name: string,
    _steps: Omit<WorkflowStep, 'id' | 'status'>[],
  ): Promise<Workflow3Instance> {
    void _name
    void _steps
    throw new Error(
      'TemporalWorkflow3Adapter.startWorkflow not implemented. ' +
      'Install @temporalio/client and configure a Temporal Server connection.',
    )
  }

  async executeStep(_stepId: string): Promise<WorkflowStep> {
    void _stepId
    throw new Error('TemporalWorkflow3Adapter.executeStep not implemented.')
  }

  async compensate(_workflowId: string): Promise<Workflow3Instance> {
    void _workflowId
    throw new Error('TemporalWorkflow3Adapter.compensate not implemented.')
  }

  async getStatus(_workflowId: string): Promise<Workflow3Instance> {
    void _workflowId
    throw new Error('TemporalWorkflow3Adapter.getStatus not implemented.')
  }
}
