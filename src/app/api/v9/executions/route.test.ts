import { afterEach, describe, expect, it, vi } from 'vitest'

import { resetV8FeatureFlags } from '@/config/v8-features'
import { resetV9FeatureFlags } from '@/config/v9-features'
import { FederatedExecutionInvocationError } from '@/server/v9/federated-execution/federated-execution-command-service'

const service = vi.hoisted(() => ({
  getFederatedExecutionSnapshot: vi.fn(),
  createFederatedExecutionInvocation: vi.fn(),
}))

vi.mock('@/server/v9/federated-execution', () => ({
  resolveFederatedExecutionGateState: (v8Flags: { federationEnabled?: boolean }, v9Flags: { federatedExecutionEnabled?: boolean }) => ({
    v8FederationEnabled: Boolean(v8Flags.federationEnabled),
    v9FederatedExecutionEnabled: Boolean(v9Flags.federatedExecutionEnabled),
  }),
  getFederatedExecutionSnapshot: service.getFederatedExecutionSnapshot,
}))

vi.mock('@/server/v9/federated-execution/federated-execution-command-service', () => ({
  FederatedExecutionInvocationError: class FederatedExecutionInvocationError extends Error {
    constructor(
      message: string,
      public readonly code: string,
    ) {
      super(message)
      this.name = 'FederatedExecutionInvocationError'
    }
  },
  createFederatedExecutionInvocation: service.createFederatedExecutionInvocation,
}))

import { GET, POST } from './route'

describe('/api/v9/executions route', () => {
  afterEach(() => {
    delete process.env.AGENTHUB_V8_FEATURES
    delete process.env.AGENTHUB_V9_FEATURES
    delete process.env.AGENTHUB_V9_GATE_OVERRIDES
    resetV8FeatureFlags()
    resetV9FeatureFlags()
    vi.clearAllMocks()
  })

  it('returns the execution snapshot when V9 is enabled by default', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = ''
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-disabled', role: 'admin' },
      query: 'dispatch',
      summary: { executions: 0, approvedExecutions: 0, blockedExecutions: 0, approvals: 0, artifacts: 0, evidence: 0, partners: 0 },
      partners: [],
      executions: [],
      approvals: [],
      artifacts: [],
      evidence: [],
      selectedExecution: null,
      selectedApproval: null,
      selectedArtifact: null,
      selectedEvidence: null,
      references: { partnerSources: [], runtimeSources: [], artifactSources: [], evidenceSources: [] },
    })

    const response = await GET(
      new Request('http://localhost/api/v9/executions?orgId=org-disabled&q=dispatch', {
        headers: { 'x-org-id': 'org-disabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    expect(service.getFederatedExecutionSnapshot).toHaveBeenCalled()
  })

  it('returns the execution snapshot when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.getFederatedExecutionSnapshot.mockResolvedValue({
      scope: { organizationId: 'org-enabled', role: 'admin' },
      query: 'dispatch',
      summary: {
        executions: 1,
        approvedExecutions: 1,
        blockedExecutions: 0,
        approvals: 1,
        artifacts: 1,
        evidence: 1,
        partners: 1,
      },
      partners: [],
      executions: [],
      approvals: [],
      artifacts: [],
      evidence: [],
      selectedExecution: null,
      selectedApproval: null,
      selectedArtifact: null,
      selectedEvidence: null,
      references: {
        partnerSources: [],
        runtimeSources: [],
        artifactSources: [],
        evidenceSources: [],
      },
    })

    const response = await GET(
      new Request('http://localhost/api/v9/executions?orgId=org-enabled&q=dispatch', {
        headers: { 'x-org-id': 'org-enabled', 'x-org-role': 'admin' },
      }),
    )

    expect(response.status).toBe(200)
    const body = (await response.json()) as { summary: { executions: number }; query: string }
    expect(body.summary.executions).toBe(1)
    expect(body.query).toBe('dispatch')
    expect(service.getFederatedExecutionSnapshot).toHaveBeenCalled()
  })

  it('creates an approved invocation when both gates are enabled', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.createFederatedExecutionInvocation.mockResolvedValue({
      executionId: 'dispatch:dtask_1',
      dispatchTaskRowId: 'dtask_1',
      parentRunId: 'run_1',
      conversationId: 'conv_1',
      projectId: 'project_1',
      taskId: 'task_1',
      approvalId: 'approval_1',
      approvalStatus: 'EXECUTED',
      taskStatus: 'READY',
      createdAt: 123,
    })

    const response = await POST(
      new Request('http://localhost/api/v9/executions?orgId=org-enabled', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-org-id': 'org-enabled',
          'x-org-role': 'admin',
        },
        body: JSON.stringify({
          projectId: 'project_1',
          taskId: 'task_1',
          approvalId: 'approval_1',
          callerOrganizationId: 'org-enabled',
          providerOrganizationId: 'org-provider',
          approvedCapabilityId: 'cap_1',
          approvedCapabilityVersion: '1.0.0',
          policyDecision: 'allow',
          inputClassification: 'internal',
          credentialBoundary: 'short-lived',
          evidenceRequirements: ['artifact-ref'],
          resolvedBy: 'user',
          actorId: 'user',
        }),
      }),
    )

    expect(response.status).toBe(201)
    expect(service.createFederatedExecutionInvocation).toHaveBeenCalled()
  })

  it('returns 409 when the invocation is outside the approved window', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.createFederatedExecutionInvocation.mockRejectedValueOnce(
      new FederatedExecutionInvocationError('Execution window has expired', 'WINDOW_EXPIRED'),
    )

    const response = await POST(
      new Request('http://localhost/api/v9/executions?orgId=org-enabled', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-org-id': 'org-enabled',
          'x-org-role': 'admin',
        },
        body: JSON.stringify({
          projectId: 'project_1',
          taskId: 'task_1',
          approvalId: 'approval_1',
          callerOrganizationId: 'org-enabled',
          providerOrganizationId: 'org-provider',
          approvedCapabilityId: 'cap_1',
          approvedCapabilityVersion: '1.0.0',
          policyDecision: 'allow',
          inputClassification: 'internal',
          credentialBoundary: 'short-lived',
          evidenceRequirements: ['artifact-ref'],
          resolvedBy: 'user',
          actorId: 'user',
        }),
      }),
    )

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'WINDOW_EXPIRED' })
  })

  it('returns 409 when partner or capability is suspended', async () => {
    process.env.AGENTHUB_V8_FEATURES = 'federationEnabled=true'
    process.env.AGENTHUB_V9_FEATURES = 'federatedExecutionEnabled=true'
    resetV8FeatureFlags()
    resetV9FeatureFlags()

    service.createFederatedExecutionInvocation.mockRejectedValueOnce(
      new FederatedExecutionInvocationError('Partner is suspended or revoked', 'REVOKED_OR_SUSPENDED'),
    )

    const response = await POST(
      new Request('http://localhost/api/v9/executions?orgId=org-enabled', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-org-id': 'org-enabled',
          'x-org-role': 'admin',
        },
        body: JSON.stringify({
          projectId: 'project_1',
          taskId: 'task_1',
          approvalId: 'approval_1',
          callerOrganizationId: 'org-enabled',
          providerOrganizationId: 'org-provider',
          approvedCapabilityId: 'cap_1',
          approvedCapabilityVersion: '1.0.0',
          policyDecision: 'allow',
          inputClassification: 'internal',
          credentialBoundary: 'short-lived',
          evidenceRequirements: ['artifact-ref'],
          resolvedBy: 'user',
          actorId: 'user',
        }),
      }),
    )

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'REVOKED_OR_SUSPENDED' })
  })
})
