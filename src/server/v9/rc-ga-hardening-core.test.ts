import { describe, expect, it } from 'vitest'
import { hardeningStages, runHardeningStages, selectHardeningStages } from '../../../scripts/run-v9-rc-ga-hardening-core.mjs'

describe('v9 rc ga hardening core', () => {
  it('keeps the release-control lane ordered and bounded', () => {
    expect(hardeningStages.map((stage) => stage.name)).toEqual([
      'Node ABI prepare',
      'Typecheck',
      'Lint',
      'Electron ABI prepare',
      'Build',
      'Release smoke',
      'Production audit',
      'Release evidence checklist',
      'Diff check',
      'Workspace clean check',
    ])
  })

  it('drops workspace clean when the implementation run is dirty by design', () => {
    expect(selectHardeningStages({ allowDirty: true }).map((stage) => stage.name)).not.toContain('Workspace clean check')
    expect(selectHardeningStages({ allowDirty: false }).map((stage) => stage.name)).toContain('Workspace clean check')
  })

  it('stops after the first failing stage and does not continue', () => {
    const seen: string[] = []

    expect(() =>
      runHardeningStages({
        stages: [
          { name: 'stage-1', command: 'node', args: ['-e', '0'] },
          { name: 'stage-2', command: 'node', args: ['-e', '0'] },
          { name: 'stage-3', command: 'node', args: ['-e', '0'] },
        ],
        runStage(stage) {
          seen.push(stage.name)
          if (stage.name === 'stage-2') {
            throw new Error('boom')
          }
        },
        log() {},
      }),
    ).toThrow('boom')

    expect(seen).toEqual(['stage-1', 'stage-2'])
  })
})
