/**
 * WorkflowAdapter — Abstraction over workflow orchestration engines.
 *
 * POC-3 Durable Workflow support.
 * Provides a common interface so the rest of the system can be
 * engine-agnostic.  Ships with a LocalWorkflowAdapter for testing
 * and development, and a TemporalWorkflowAdapter stub for production.
 */

import type { Workflow, WorkflowStep, WorkflowStepHandler } from './workflow-service'

// ─── Adapter interface ───────────────────────────────────

export interface WorkflowAdapter {
  /** Unique name for this adapter implementation */
  readonly name: string

  /** Create a new workflow instance in the engine */
  createWorkflow(runId: string, steps: Omit<WorkflowStep, 'id' | 'status' | 'output'>[]): Promise<Workflow>

  /** Signal the engine to start executing the workflow */
  startWorkflow(workflowId: string): Promise<void>

  /** Pause the workflow (e.g. waiting for approval) */
  pauseWorkflow(workflowId: string): Promise<Workflow>

  /** Resume a paused workflow */
  resumeWorkflow(workflowId: string): Promise<Workflow>

  /** Request compensation / rollback for the workflow */
  compensate(workflowId: string): Promise<Workflow>

  /** Poll the current status and full state */
  getStatus(workflowId: string): Promise<Workflow>

  /** Register a step handler (action or compensation) */
  registerStepHandler(label: string, handler: WorkflowStepHandler): void
}

// ─── In-memory / Local adapter ───────────────────────────

import { WorkflowService } from './workflow-service'

export class LocalWorkflowAdapter implements WorkflowAdapter {
  readonly name = 'local'

  private readonly service: WorkflowService

  constructor(service?: WorkflowService) {
    this.service = service ?? new WorkflowService()
  }

  async createWorkflow(
    runId: string,
    steps: Omit<WorkflowStep, 'id' | 'status' | 'output'>[],
  ): Promise<Workflow> {
    return this.service.createWorkflow(runId, steps)
  }

  async startWorkflow(workflowId: string): Promise<void> {
    const workflow = this.service.getStatus(workflowId)
    // Execute all pending steps sequentially
    for (const step of workflow.steps) {
      if (step.status === 'pending') {
        await this.service.executeStep(step.id)
      }
    }
  }

  async pauseWorkflow(workflowId: string): Promise<Workflow> {
    return this.service.pauseWorkflow(workflowId)
  }

  async resumeWorkflow(workflowId: string): Promise<Workflow> {
    return this.service.resumeWorkflow(workflowId)
  }

  async compensate(workflowId: string): Promise<Workflow> {
    return this.service.compensate(workflowId)
  }

  async getStatus(workflowId: string): Promise<Workflow> {
    return this.service.getStatus(workflowId)
  }

  registerStepHandler(label: string, handler: WorkflowStepHandler): void {
    this.service.registerStepHandler(label, handler)
  }
}

// ─── Temporal adapter (stub) ─────────────────────────────

/**
 * TemporalWorkflowAdapter connects to a Temporal Server for
 * production-grade durable execution.
 *
 * TODO: Install @temporalio/client and fill in the implementation
 * once Temporal is stood up in the target environment.
 */
export class TemporalWorkflowAdapter implements WorkflowAdapter {
  readonly name = 'temporal'

  // Placeholder — would hold a Temporal Client connection
  // private readonly client: Connection

  constructor() {
    // Stub: this.connection = new Connection(...)
  }

  async createWorkflow(
    runId: string,
    _steps: Omit<WorkflowStep, 'id' | 'status' | 'output'>[],
  ): Promise<Workflow> {
    void runId
    void _steps
    // TODO: TemporalClient.start('evalWorkflow', { args: [runId, steps] })
    throw new Error(
      `TemporalWorkflowAdapter.createWorkflow not implemented. ` +
      `Install @temporalio/client and configure a Temporal Server connection.`,
    )
  }

  async startWorkflow(_workflowId: string): Promise<void> {
    void _workflowId
    throw new Error('TemporalWorkflowAdapter.startWorkflow not implemented.')
  }

  async pauseWorkflow(_workflowId: string): Promise<Workflow> {
    void _workflowId
    throw new Error('TemporalWorkflowAdapter.pauseWorkflow not implemented.')
  }

  async resumeWorkflow(_workflowId: string): Promise<Workflow> {
    void _workflowId
    throw new Error('TemporalWorkflowAdapter.resumeWorkflow not implemented.')
  }

  async compensate(_workflowId: string): Promise<Workflow> {
    void _workflowId
    throw new Error('TemporalWorkflowAdapter.compensate not implemented.')
  }

  async getStatus(_workflowId: string): Promise<Workflow> {
    void _workflowId
    throw new Error('TemporalWorkflowAdapter.getStatus not implemented.')
  }

  registerStepHandler(_label: string, _handler: WorkflowStepHandler): void {
    void _label
    void _handler
    throw new Error('TemporalWorkflowAdapter.registerStepHandler not implemented.')
  }
}
