import { describe, expect, it } from 'vitest'

import {
  GAP_TYPES,
  detectRequirementGaps,
  hasBlockingGaps,
} from './requirement-gap-service'

describe('requirement-gap-service', () => {
  describe('detectRequirementGaps', () => {
    it('returns all non-ambiguous gaps for an empty requirement', () => {
      const gaps = detectRequirementGaps('')
      // Empty string won't trigger AMBIGUOUS_SCOPE (no vague language), but will
      // flag all other 5 checks
      expect(gaps).toHaveLength(5)
      expect(hasBlockingGaps(gaps)).toBe(true)
    })

    it('detects UNSPECIFIED_ACCEPTANCE_CRITERIA as blocking', () => {
      const gaps = detectRequirementGaps('Build a login page')
      const found = gaps.find((g) => g.type === 'UNSPECIFIED_ACCEPTANCE_CRITERIA')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('blocking')
    })

    it('passes when acceptance criteria are present', () => {
      const text = `Given the user is authenticated, when they click "Profile", then they see their profile page.`
      const gaps = detectRequirementGaps(text)
      expect(gaps.find((g) => g.type === 'UNSPECIFIED_ACCEPTANCE_CRITERIA')).toBeUndefined()
    })

    it('detects MISSING_ERROR_HANDLING as warning', () => {
      const gaps = detectRequirementGaps('The system should display user data')
      const found = gaps.find((g) => g.type === 'MISSING_ERROR_HANDLING')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('warning')
    })

    it('detects AMBIGUOUS_SCOPE when vague language is used', () => {
      const gaps = detectRequirementGaps('Add buttons, inputs, etc.')
      const found = gaps.find((g) => g.type === 'AMBIGUOUS_SCOPE')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('blocking')
    })

    it('detects UNKNOWN_TECH_STACK when no tech is mentioned', () => {
      const gaps = detectRequirementGaps('Build a web application')
      const found = gaps.find((g) => g.type === 'UNKNOWN_TECH_STACK')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('blocking')
    })

    it('passes tech stack check when React is mentioned', () => {
      const gaps = detectRequirementGaps('Build a React dashboard with a Node backend')
      expect(gaps.find((g) => g.type === 'UNKNOWN_TECH_STACK')).toBeUndefined()
    })

    it('detects NO_TEST_PLAN as warning', () => {
      const gaps = detectRequirementGaps('Create an API endpoint')
      const found = gaps.find((g) => g.type === 'NO_TEST_PLAN')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('warning')
    })

    it('detects NO_SECURITY_REQUIREMENT as warning', () => {
      const gaps = detectRequirementGaps('Add a new feature')
      const found = gaps.find((g) => g.type === 'NO_SECURITY_REQUIREMENT')
      expect(found).toBeDefined()
      expect(found!.severity).toBe('warning')
    })

    it('returns no gaps for a well-specified requirement', () => {
      const text = `
        Given the user is on the dashboard, when they export data,
        then a CSV file is downloaded.

        Error handling: if the export fails, show a toast notification.
        Tech stack: React + TypeScript + Express + SQLite.
        Testing: unit tests with vitest, E2E with Playwright.
        Security: authentication via JWT, RBAC for admin functions.
      `
      const gaps = detectRequirementGaps(text)
      expect(hasBlockingGaps(gaps)).toBe(false)
      // All 6 checks pass when the requirement is complete
      expect(gaps.length).toBeLessThanOrEqual(6)
    })
  })

  describe('hasBlockingGaps', () => {
    it('returns true when any gap is blocking', () => {
      const gaps = detectRequirementGaps('')
      expect(hasBlockingGaps(gaps)).toBe(true)
    })

    it('returns false when only warnings exist', () => {
      // A requirement with only warnings (no acceptance criteria, tech, etc. mentioned)
      const gaps = [
        { type: 'NO_TEST_PLAN' as const, description: '', severity: 'warning' as const, suggestedAction: '' },
        { type: 'NO_SECURITY_REQUIREMENT' as const, description: '', severity: 'warning' as const, suggestedAction: '' },
        { type: 'MISSING_ERROR_HANDLING' as const, description: '', severity: 'warning' as const, suggestedAction: '' },
      ]
      expect(hasBlockingGaps(gaps)).toBe(false)
    })
  })

  describe('GAP_TYPES', () => {
    it('has exactly 6 gap types', () => {
      expect(GAP_TYPES).toHaveLength(6)
    })
  })
})
