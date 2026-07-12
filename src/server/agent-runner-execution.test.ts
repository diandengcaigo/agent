import { describe, expect, it } from 'vitest'

import {
  buildContinuationPrompt,
  buildTaskContinuationContext,
  MAX_CHILD_TASK_ATTEMPTS,
} from './agent-runner-execution'

type ContinuationEvaluation = Parameters<typeof buildTaskContinuationContext>[1]
type ContinuationTask = Parameters<typeof buildContinuationPrompt>[1]

describe('agent-runner-execution continuation helpers', () => {
  it('embeds bounded attempt metadata and previous failure context in continuation prompts', () => {
    const task = { id: 't1' } as ContinuationTask
    const prompt = buildContinuationPrompt('base prompt', task, 2, '<previous_attempt>fail</previous_attempt>')

    expect(prompt).toContain('base prompt')
    expect(prompt).toContain(`attempt 2/${MAX_CHILD_TASK_ATTEMPTS}`)
    expect(prompt).toContain('<continuation>')
    expect(prompt).toContain('<previous_attempt>fail</previous_attempt>')
    expect(prompt).toContain('report_task_result')
  })

  it('includes the prior failure, target paths, and verification evidence in the retry context', () => {
    const task = {
      id: 't1',
      targetPaths: ['src/server/foo.ts', 'src/server/bar.ts'],
    } as ContinuationTask
    const evaluation = {
      result: {
        status: 'failed',
        error: 'missing required report',
        taskReport: null,
      },
      verificationResults: [
        {
          command: 'pnpm test src/server/foo.test.ts',
          cwd: 'src/server',
          exitCode: 1,
          timedOut: false,
          ok: false,
          error: 'test failed',
          prepare: true,
        },
      ],
    } as unknown as ContinuationEvaluation

    const context = buildTaskContinuationContext(task, evaluation, 3, MAX_CHILD_TASK_ATTEMPTS)

    expect(context).toContain('<previous_attempt>')
    expect(context).toContain('<attempt>3/4</attempt>')
    expect(context).toContain('<status>failed</status>')
    expect(context).toContain('<missing_report>true</missing_report>')
    expect(context).toContain('missing required report')
    expect(context).toContain('<target_paths>')
    expect(context).toContain('src/server/foo.ts')
    expect(context).toContain('src/server/bar.ts')
    expect(context).toContain('<verification_results>')
    expect(context).toContain('pnpm test src/server/foo.test.ts')
    expect(context).toContain('prepare="true"')
    expect(context).toContain('test failed')
  })
})
