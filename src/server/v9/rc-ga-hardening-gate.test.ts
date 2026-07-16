import { describe, expect, it } from 'vitest'
import { hardeningStages } from '../../../scripts/run-v9-rc-ga-hardening-core.mjs'

describe('run-v9-rc-ga-hardening', () => {
  it('keeps the ABI gate sequence before build and workspace checks', () => {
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

  it('does not include RC, observation, or tag execution stages', () => {
    const forbidden = hardeningStages.flatMap((stage) => [
      stage.name,
      stage.command,
      ...(stage.args ?? []),
    ])

    expect(
      forbidden.some((value) =>
        /tag|observation|sign[- ]?off|release candidate|rc tag|ga tag|push --tags/i.test(String(value)),
      ),
    ).toBe(false)
  })
})
