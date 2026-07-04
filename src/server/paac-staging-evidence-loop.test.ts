import { describe, expect, it } from 'vitest'

import { summarizePaacStagingEvidenceLoop } from './paac-staging-evidence-loop'

describe('paac-staging-evidence-loop', () => {
  it('marks the loop ready when staging target and evidence are present', () => {
    const run = summarizePaacStagingEvidenceLoop({
      plan: {
        projectId: 'proj-1',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        stagingUrl: 'https://staging.example.com',
        buildId: 'build-123',
      },
      qualificationRun: {
        id: 'rel-1:proj-1:qualification',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        qualified: true,
        status: 'pass',
        current: 'qualified',
        summary: 'qualification ok',
        generatedAt: 1,
        checks: [
          { id: 'acceptance', title: 'Acceptance', domain: 'acceptance', passed: true, evidence: ['ok'], blockers: [] },
          { id: 'dossier', title: 'Dossier', domain: 'delivery', passed: true, evidence: ['ok'], blockers: [] },
          { id: 'smoke', title: 'Smoke', domain: 'runtime', passed: true, evidence: ['ok'], blockers: [] },
          { id: 'bundle', title: 'Bundle', domain: 'evidence', passed: true, evidence: ['ok'], blockers: [] },
        ],
        evidenceBundle: ['src/server/paac-qualification-service.ts'],
        acceptanceRun: {} as never,
        dossierRun: {} as never,
        providerSmokeMatrix: {} as never,
      },
      providerSmokeMatrix: {
        readiness: {
          provider: 'openai',
          command: 'pnpm smoke',
          automatedReady: true,
          missing: [],
          notes: [],
        },
        providerCatalogCount: 4,
        smokeCoverageReady: true,
        status: 'warn',
        current: 'provider matrix ready',
        controls: ['keep'],
        evidence: ['src/server/provider-smoke-matrix.ts'],
        rows: [
          {
            id: 'openai-direct',
            title: 'OpenAI direct smoke',
            adapterName: 'custom',
            providerKinds: ['openai'],
            coverageStatus: 'pass',
            current: 'ok',
            nextAction: 'keep',
            evidence: ['ok'],
          },
          {
            id: 'openai-compatible',
            title: 'OpenAI-compatible smoke',
            adapterName: 'custom',
            providerKinds: ['openai-compatible'],
            coverageStatus: 'pass',
            current: 'ok',
            nextAction: 'keep',
            evidence: ['ok'],
          },
          {
            id: 'anthropic-direct',
            title: 'Anthropic smoke',
            adapterName: 'claude-code',
            providerKinds: ['anthropic'],
            coverageStatus: 'pass',
            current: 'ok',
            nextAction: 'keep',
            evidence: ['ok'],
          },
        ],
      },
      workspaceRoot: 'E:/bitdance-agenthub',
    })

    expect(run.readyToExecute).toBe(true)
    expect(run.status).toBe('pass')
    expect(run.checks).toHaveLength(5)
    expect(run.recordTemplate).toContain('stagingUrl')
    expect(run.current).toContain('ready')
  })

  it('blocks the loop when the staging target is missing', () => {
    const run = summarizePaacStagingEvidenceLoop({
      plan: {
        projectId: 'proj-1',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
      },
      qualificationRun: {
        id: 'rel-1:proj-1:qualification',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        qualified: true,
        status: 'pass',
        current: 'qualified',
        summary: 'qualification ok',
        generatedAt: 1,
        checks: [],
        evidenceBundle: ['src/server/paac-qualification-service.ts'],
        acceptanceRun: {} as never,
        dossierRun: {} as never,
        providerSmokeMatrix: {} as never,
      },
      providerSmokeMatrix: {
        readiness: {
          provider: 'openai',
          command: 'pnpm smoke',
          automatedReady: false,
          missing: ['provider key'],
          notes: [],
        },
        providerCatalogCount: 4,
        smokeCoverageReady: false,
        status: 'warn',
        current: 'provider matrix missing readiness',
        controls: ['keep'],
        evidence: ['src/server/provider-smoke-matrix.ts'],
        rows: [],
      },
      workspaceRoot: 'E:/bitdance-agenthub',
    })

    expect(run.readyToExecute).toBe(false)
    expect(run.status).toBe('warn')
    expect(run.checks.find((check) => check.id === 'staging-target')?.passed).toBe(false)
  })
})
