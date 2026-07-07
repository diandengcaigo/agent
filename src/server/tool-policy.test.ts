import { describe, expect, it } from 'vitest'

import {
  classifyToolPolicy,
  classifyDependencyFileRisk,
  DEPENDENCY_FILE_PATTERNS,
  type ToolPolicy,
} from '@/server/tool-policy'

describe('DEPENDENCY_FILE_PATTERNS', () => {
  it('matches package.json', () => {
    expect(/package\.json$/.test('package.json')).toBe(true)
    expect(/package\.json$/.test('/project/package.json')).toBe(true)
    expect(/package\.json$/.test('C:\\project\\package.json')).toBe(true)
  })

  it('matches pnpm-lock.yaml', () => {
    expect(/pnpm-lock\.yaml$/.test('pnpm-lock.yaml')).toBe(true)
    expect(/pnpm-lock\.yaml$/.test('app/pnpm-lock.yaml')).toBe(true)
  })

  it('matches package-lock.json', () => {
    expect(/package-lock\.json$/.test('package-lock.json')).toBe(true)
  })

  it('matches yarn.lock', () => {
    expect(/yarn\.lock$/.test('yarn.lock')).toBe(true)
  })

  it('matches .npmrc', () => {
    expect(/\.npmrc$/.test('.npmrc')).toBe(true)
  })

  it('does NOT match normal files', () => {
    for (const p of DEPENDENCY_FILE_PATTERNS) {
      expect(p.test('src/foo.ts')).toBe(false)
      expect(p.test('README.md')).toBe(false)
      expect(p.test('Dockerfile')).toBe(false)
    }
  })
})

describe('classifyDependencyFileRisk', () => {
  it('returns high-risk policy for package.json', () => {
    const result = classifyDependencyFileRisk('package.json')
    expect(result).not.toBeNull()
    expect(result!.riskLevel).toBe('high')
    expect(result!.approvalRequired).toBe(true)
    expect(result!.reasons).toContain('Modifies dependency manifest — audit required')
  })

  it('returns high-risk policy for pnpm-lock.yaml', () => {
    const result = classifyDependencyFileRisk('/some/project/pnpm-lock.yaml')
    expect(result).not.toBeNull()
    expect(result!.riskLevel).toBe('high')
  })

  it('returns high-risk policy for package-lock.json', () => {
    const result = classifyDependencyFileRisk('node_modules/../package-lock.json')
    expect(result).not.toBeNull()
    expect(result!.riskLevel).toBe('high')
  })

  it('returns high-risk policy for yarn.lock', () => {
    const result = classifyDependencyFileRisk('yarn.lock')
    expect(result).not.toBeNull()
    expect(result!.riskLevel).toBe('high')
  })

  it('returns high-risk policy for .npmrc', () => {
    const result = classifyDependencyFileRisk('/home/user/project/.npmrc')
    expect(result).not.toBeNull()
    expect(result!.riskLevel).toBe('high')
  })

  it('returns null for normal TypeScript file', () => {
    const result = classifyDependencyFileRisk('src/index.ts')
    expect(result).toBeNull()
  })

  it('returns null for normal markdown file', () => {
    const result = classifyDependencyFileRisk('README.md')
    expect(result).toBeNull()
  })
})

describe('classifyToolPolicy — fs_write dependency file escalation', () => {
  it('upgrades package.json write to high risk', () => {
    const policy = classifyToolPolicy('fs_write', { path: 'package.json' })
    expect(policy.riskLevel).toBe('high')
    expect(policy.approvalRequired).toBe(true)
    expect(policy.reasons).toContain('Modifies dependency manifest — audit required')
  })

  it('upgrades pnpm-lock.yaml write to high risk', () => {
    const policy = classifyToolPolicy('fs_write', { path: '/workspace/pnpm-lock.yaml' })
    expect(policy.riskLevel).toBe('high')
    expect(policy.approvalRequired).toBe(true)
  })

  it('upgrades .npmrc write to high risk', () => {
    const policy = classifyToolPolicy('fs_write', { path: '.npmrc' })
    expect(policy.riskLevel).toBe('high')
    expect(policy.approvalRequired).toBe(true)
  })

  it('keeps normal .ts file write at medium risk', () => {
    const policy = classifyToolPolicy('fs_write', { path: 'src/components/button.ts' })
    expect(policy.riskLevel).toBe('medium')
    expect(policy.approvalRequired).toBe(true)
    expect(policy.reasons).toContain('Writes to the workspace filesystem')
  })

  it('keeps normal .tsx file write at medium risk', () => {
    const policy = classifyToolPolicy('fs_write', { path: 'src/app/page.tsx' })
    expect(policy.riskLevel).toBe('medium')
  })

  it('keeps fs_write without args at medium risk (backward compat)', () => {
    const policy = classifyToolPolicy('fs_write')
    expect(policy.riskLevel).toBe('medium')
    expect(policy.approvalRequired).toBe(true)
  })

  it('keeps fs_write with unknown args at medium risk', () => {
    const policy = classifyToolPolicy('fs_write', { someOtherArg: 'value' })
    expect(policy.riskLevel).toBe('medium')
  })
})

describe('classifyToolPolicy — read tools stay low risk', () => {
  it('classifies fs_read as low risk', () => {
    const policy = classifyToolPolicy('fs_read')
    expect(policy.riskLevel).toBe('low')
    expect(policy.approvalRequired).toBe(false)
    expect(policy.sideEffectClass).toBe('read')
  })

  it('classifies fs_list as low risk', () => {
    const policy = classifyToolPolicy('fs_list')
    expect(policy.riskLevel).toBe('low')
  })
})

describe('classifyToolPolicy — other tool categories', () => {
  it('classifies deploy_artifact as high risk', () => {
    const policy = classifyToolPolicy('deploy_artifact')
    expect(policy.riskLevel).toBe('high')
    expect(policy.approvalRequired).toBe(true)
  })

  it('classifies bash as high risk', () => {
    const policy = classifyToolPolicy('bash')
    expect(policy.riskLevel).toBe('high')
    expect(policy.approvalRequired).toBe(true)
  })

  it('classifies write_artifact as medium risk', () => {
    const policy = classifyToolPolicy('write_artifact')
    expect(policy.riskLevel).toBe('medium')
  })

  it('returns unknown-low for unclassified tools', () => {
    const policy = classifyToolPolicy('some_future_tool')
    expect(policy.riskLevel).toBe('low')
    expect(policy.sideEffectClass).toBe('unknown')
  })
})
