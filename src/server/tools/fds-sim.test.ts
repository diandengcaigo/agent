import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { fdsSimTool } from './fds-sim'
import { toolRegistry } from './registry'
import type { ToolContext } from './types'

let caseDir: string
let oldCaseDir: string | undefined
let oldBinary: string | undefined

function ctx(): ToolContext {
  return {
    conversationId: 'conv_test',
    workspacePath: caseDir,
    agentId: 'ag_fds_engineer',
    runId: 'run_test',
    abortSignal: new AbortController().signal,
  }
}

beforeEach(() => {
  caseDir = mkdtempSync(path.join(os.tmpdir(), 'agenthub-fds-'))
  oldCaseDir = process.env.FDS_CASE_DIR
  oldBinary = process.env.FDS_BINARY
  process.env.FDS_CASE_DIR = caseDir
  delete process.env.FDS_BINARY
})

afterEach(() => {
  if (oldCaseDir === undefined) delete process.env.FDS_CASE_DIR
  else process.env.FDS_CASE_DIR = oldCaseDir

  if (oldBinary === undefined) delete process.env.FDS_BINARY
  else process.env.FDS_BINARY = oldBinary

  rmSync(caseDir, { recursive: true, force: true })
})

describe('fdsSimTool', () => {
  it('lists fds cases without requiring the fds binary', async () => {
    writeFileSync(path.join(caseDir, 'vehicle.fds'), '&HEAD CHID="vehicle" /\n')
    writeFileSync(path.join(caseDir, 'notes.txt'), 'ignore me\n')

    const result = await fdsSimTool.handler({ command: 'list_cases' }, ctx())

    expect(result).toEqual({
      ok: true,
      value: {
        caseDir,
        cases: ['vehicle.fds'],
      },
    })
  })

  it('rejects case paths outside the configured case directory', async () => {
    const result = await fdsSimTool.handler({
      command: 'validate',
      casePath: '..\\outside.fds',
    }, ctx())

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('casePath must stay inside FDS_CASE_DIR')
    }
  })

  it('returns a clear error when the fds binary is missing', async () => {
    writeFileSync(path.join(caseDir, 'vehicle.fds'), '&HEAD CHID="vehicle" /\n')
    process.env.FDS_BINARY = path.join(caseDir, 'missing-fds.exe')

    const result = await fdsSimTool.handler({
      command: 'validate',
      casePath: 'vehicle.fds',
      timeoutMs: 1000,
    }, ctx())

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toContain('FDS binary not found')
      expect(result.error).toContain('FDS_BINARY')
    }
  })
})

describe('toolRegistry fds_sim registration', () => {
  it('registers fds_sim in the tool registry', () => {
    expect(toolRegistry.get('fds_sim')).toBe(fdsSimTool)
  })
})
