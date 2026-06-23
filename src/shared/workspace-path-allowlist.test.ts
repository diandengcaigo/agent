import { describe, expect, it } from 'vitest'

import {
  describeWorkspacePathAllowlist,
  formatWorkspacePathAllowlist,
  parseWorkspacePathAllowlist,
} from './workspace-path-allowlist'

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

  it('describes an empty allowlist as full workspace access', () => {
    expect(describeWorkspacePathAllowlist([])).toEqual({
      restricted: false,
      label: 'Full workspace',
      paths: ['workspace/*'],
      overflowCount: 0,
    })
  })

  it('describes a restricted allowlist with stable visible entries and overflow count', () => {
    expect(describeWorkspacePathAllowlist(['src', 'docs', 'apps/web', 'tests'], 2)).toEqual({
      restricted: true,
      label: 'Limited to 4 paths',
      paths: ['src', 'docs'],
      overflowCount: 2,
    })
  })
})
