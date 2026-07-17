import { describe, expect, it } from 'vitest'

import { buildPackGovernance, buildSkillBundleGovernance } from './capability-import-governance'

describe('capability import governance', () => {
  it('builds a shared compatibility matrix for skill bundles', () => {
    const governance = buildSkillBundleGovernance({
      targetOrganizationId: 'org-governance',
      targetRole: 'admin',
      skills: [{ name: 'skill-a' }, { name: 'skill-b' }],
    })

    expect(governance.capabilityFamily).toBe('skill')
    expect(governance.compatibility.status).toBe('PASS')
    expect(governance.permissionSummary.canMutate).toBe(true)
    expect(governance.provenanceRef).toContain('skill:')
    expect(governance.sourceRefs).toEqual(['skill:skill-a', 'skill:skill-b'])
  })

  it('blocks external sources by default', () => {
    const governance = buildPackGovernance({
      targetOrganizationId: 'org-governance',
      targetRole: 'admin',
      packSlug: 'software-delivery-pack',
      packVersion: '1.0.0',
      sourceRefs: ['pack:software-delivery-pack@1.0.0'],
      allowExternalSources: false,
    })

    expect(governance.capabilityFamily).toBe('pack')
    expect(governance.compatibility.status).toBe('PASS')
    expect(governance.permissionSummary.canMutate).toBe(true)
  })

  it('rejects viewer role for mutations', () => {
    const governance = buildSkillBundleGovernance({
      targetOrganizationId: 'org-governance',
      targetRole: 'viewer',
      skills: [{ name: 'skill-a' }],
    })

    expect(governance.compatibility.status).toBe('FAIL')
    expect(governance.permissionSummary.canMutate).toBe(false)
  })
})
