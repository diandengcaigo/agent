import { describe, expect, it } from 'vitest'

import {
  normalizeActionIds,
  normalizeCapabilityIds,
  normalizePermissionIds,
  normalizeRequestedToolIds,
} from './capability-registry'

describe('capability-registry', () => {
  it('keeps canonical capability ids and returns unknown values for risk classification', () => {
    expect(normalizeCapabilityIds(['code_review', 'front-end', 'testing'])).toEqual({
      known: ['code_review', 'testing'],
      unknown: ['front-end'],
    })
  })

  it('keeps canonical tool ids and returns unknown display names', () => {
    expect(normalizeRequestedToolIds(['fs_read', 'read_file', 'bash'])).toEqual({
      known: ['fs_read', 'bash'],
      unknown: ['read_file'],
    })
  })

  it('keeps canonical permission ids', () => {
    expect(normalizePermissionIds(['workspace_read', 'external_publish', 'publish'])).toEqual({
      known: ['workspace_read', 'external_publish'],
      unknown: ['publish'],
    })
  })

  it('keeps canonical action ids and returns unknown actions', () => {
    expect(normalizeActionIds(['delete_file', 'format_disk', 'deploy'])).toEqual({
      known: ['delete_file', 'deploy'],
      unknown: ['format_disk'],
    })
  })
})
