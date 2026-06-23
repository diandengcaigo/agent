import { describe, expect, it } from 'vitest'

import { formatWorkspacePathAllowlist, parseWorkspacePathAllowlist } from './workspace-path-allowlist'

describe('workspace path allowlist form helpers', () => {
  it('parses newline and comma separated entries', () => {
    expect(parseWorkspacePathAllowlist('src\n docs,tests ')).toEqual(['src', 'docs', 'tests'])
  })

  it('drops empty entries and de-duplicates while preserving order', () => {
    expect(parseWorkspacePathAllowlist('src\n\nsrc, docs , src/app')).toEqual([
      'src',
      'docs',
      'src/app',
    ])
  })

  it('formats one entry per line for editing', () => {
    expect(formatWorkspacePathAllowlist(['src', 'docs/readme.md'])).toBe('src\ndocs/readme.md')
  })
})

