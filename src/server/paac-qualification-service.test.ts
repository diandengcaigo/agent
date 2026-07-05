import { describe, expect, it } from 'vitest'

import {
  summarizePaacQualificationService,
  type PaacQualificationServicePlan,
} from './paac-qualification-service'

describe('paac-qualification-service', () => {
  it('combines acceptance, dossier, and smoke evidence into a qualification run', () => {
    const plan: PaacQualificationServicePlan = {
      projectId: 'proj-1',
      releaseId: 'rel-1',
      deploymentProfile: 'enterprise',
    }

    const run = summarizePaacQualificationService({
      plan,
      acceptanceRun: {
        id: 'rel-1:proj-1:enterprise',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        passed: true,
        summary: 'acceptance ok',
        generatedAt: 1,
        checks: [
          { id: 'acceptance-core', title: 'Acceptance core', domain: 'acceptance', passed: true, evidence: ['ok'], blockers: [] },
        ],
      },
      dossierRun: {
        id: 'rel-1:proj-1:delivery',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        passed: true,
        summary: 'dossier ok',
        generatedAt: 2,
        checks: [
          { id: 'dossier-core', title: 'Dossier core', domain: 'delivery', passed: true, evidence: ['ok'], blockers: [] },
        ],
      },
      providerSmokeMatrix: {
        readiness: {
          provider: 'openai',
          command: 'pnpm smoke',
          automatedReady: true,
          missing: [],
          notes: ['ready'],
        },
        providerCatalogCount: 4,
        smokeCoverageReady: true,
        status: 'warn',
        current: 'provider matrix is ready',
        controls: ['keep lanes'],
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
            evidence: ['a'],
          },
          {
            id: 'openai-compatible',
            title: 'OpenAI-compatible smoke',
            adapterName: 'custom',
            providerKinds: ['openai-compatible'],
            coverageStatus: 'pass',
            current: 'ok',
            nextAction: 'keep',
            evidence: ['b'],
          },
          {
            id: 'anthropic-direct',
            title: 'Anthropic smoke',
            adapterName: 'claude-code',
            providerKinds: ['anthropic'],
            coverageStatus: 'pass',
            current: 'ok',
            nextAction: 'keep',
            evidence: ['c'],
          },
        ],
      },
    })

    expect(run.qualified).toBe(true)
    expect(run.status).toBe('pass')
    expect(run.checks).toHaveLength(4)
    expect(run.evidenceBundle).toContain('src/server/paac-qualification-service.ts')
    expect(run.summary).toContain('passed')
  })

  it('blocks qualification when the provider smoke matrix is not ready', () => {
    const run = summarizePaacQualificationService({
      plan: {
        projectId: 'proj-1',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
      },
      acceptanceRun: {
        id: 'rel-1:proj-1:enterprise',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        passed: true,
        summary: 'acceptance ok',
        generatedAt: 1,
        checks: [],
      },
      dossierRun: {
        id: 'rel-1:proj-1:delivery',
        projectId: 'proj-1',
        projectName: 'Demo Project',
        releaseId: 'rel-1',
        deploymentProfile: 'enterprise',
        passed: true,
        summary: 'dossier ok',
        generatedAt: 2,
        checks: [],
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
        controls: ['keep lanes'],
        evidence: ['src/server/provider-smoke-matrix.ts'],
        rows: [],
      },
    })

    expect(run.qualified).toBe(false)
    expect(run.status).toBe('fail')
    expect(run.checks.find((check) => check.id === 'provider-smoke-matrix')?.passed).toBe(false)
    expect(
      run.checks
        .find((check) => check.id === 'provider-smoke-matrix')
        ?.blockers.some((blocker) => blocker.includes('Missing provider smoke input')),
    ).toBe(true)
  })
})
