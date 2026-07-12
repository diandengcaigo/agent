import { describe, expect, it } from 'vitest'

import { isTransientRebuildFailure } from '../../scripts/sqlite-abi-utils.mjs'

describe('sqlite-abi-utils transient rebuild detection', () => {
  it('treats busy-lock rebuild failures as transient', () => {
    expect(
      isTransientRebuildFailure({
        stdout: '',
        stderr: 'prebuild-install warn install EBUSY: resource busy or locked',
        error: null,
      }),
    ).toBe(true)
    expect(
      isTransientRebuildFailure({
        stdout: '',
        stderr: 'LINK : fatal error LNK1104: cannot open file',
        error: null,
      }),
    ).toBe(true)
  })

  it('does not treat unrelated failures as transient', () => {
    expect(
      isTransientRebuildFailure({
        stdout: '',
        stderr: 'some other build error',
        error: null,
      }),
    ).toBe(false)
  })
})
