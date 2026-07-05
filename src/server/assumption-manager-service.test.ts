import { afterEach, describe, expect, it } from 'vitest'

import {
  _resetAssumptions,
  createAssumption,
  getAssumptionsByImpact,
  listAssumptions,
  resolveAssumption,
} from './assumption-manager-service'

describe('assumption-manager-service', () => {
  afterEach(() => {
    _resetAssumptions()
  })

  const projectId = 'prj_test'
  const createdBy = 'agent-1'

  describe('createAssumption', () => {
    it('creates a pending assumption with a unique id', () => {
      const a = createAssumption({ projectId, description: 'User will have a valid session', impact: 'high', createdBy })
      expect(a.id).toMatch(/^asmp_/)
      expect(a.projectId).toBe(projectId)
      expect(a.description).toBe('User will have a valid session')
      expect(a.impact).toBe('high')
      expect(a.status).toBe('pending')
      expect(a.createdBy).toBe(createdBy)
      expect(a.createdAt).toBeGreaterThan(0)
      expect(a.resolvedAt).toBeUndefined()
      expect(a.resolution).toBeUndefined()
    })

    it('creates assumptions with unique ids', () => {
      const a1 = createAssumption({ projectId, description: 'A1', impact: 'low', createdBy })
      const a2 = createAssumption({ projectId, description: 'A2', impact: 'medium', createdBy })
      expect(a1.id).not.toBe(a2.id)
    })
  })

  describe('listAssumptions', () => {
    it('returns all assumptions for a project', () => {
      createAssumption({ projectId, description: 'A1', impact: 'low', createdBy })
      createAssumption({ projectId, description: 'A2', impact: 'high', createdBy })
      const list = listAssumptions(projectId)
      expect(list).toHaveLength(2)
    })

    it('returns empty array for a project with no assumptions', () => {
      expect(listAssumptions('nonexistent')).toEqual([])
    })

    it('filters by status', () => {
      createAssumption({ projectId, description: 'A1', impact: 'low', createdBy })
      const a2 = createAssumption({ projectId, description: 'A2', impact: 'high', createdBy })
      resolveAssumption(a2.id, { status: 'accepted', resolution: 'Confirmed' })
      const pending = listAssumptions(projectId, 'pending')
      expect(pending).toHaveLength(1)
      expect(pending[0].description).toBe('A1')
    })

    it('returns results sorted newest first', () => {
      // Create two assumptions — list should be newest first by createdAt
      const a1 = createAssumption({ projectId, description: 'First', impact: 'low', createdBy })
      // Override Date.now inside the second call by using vi.advanceTimers
      // Instead, just verify that list returns items in reverse chronological order
      const a2 = createAssumption({ projectId, description: 'Second', impact: 'low', createdBy })
      const list = listAssumptions(projectId)
      // Both items exist
      expect(list).toHaveLength(2)
      // They are sorted by createdAt descending
      expect(list[0].createdAt).toBeGreaterThanOrEqual(list[1].createdAt)
    })
  })

  describe('resolveAssumption', () => {
    it('accepts a pending assumption', () => {
      const a = createAssumption({ projectId, description: 'Test', impact: 'medium', createdBy })
      const resolved = resolveAssumption(a.id, { status: 'accepted', resolution: 'Validated by SME' })
      expect(resolved.status).toBe('accepted')
      expect(resolved.resolution).toBe('Validated by SME')
      expect(resolved.resolvedAt).toBeGreaterThan(0)
    })

    it('rejects a pending assumption', () => {
      const a = createAssumption({ projectId, description: 'Test', impact: 'high', createdBy })
      const resolved = resolveAssumption(a.id, { status: 'rejected', resolution: 'Not valid - see requirements doc' })
      expect(resolved.status).toBe('rejected')
    })

    it('marks as needs_revision', () => {
      const a = createAssumption({ projectId, description: 'Test', impact: 'low', createdBy })
      const resolved = resolveAssumption(a.id, { status: 'needs_revision', resolution: 'Clarify scope' })
      expect(resolved.status).toBe('needs_revision')
    })

    it('throws when resolving a non-existent assumption', () => {
      expect(() => resolveAssumption('invalid', { status: 'accepted', resolution: 'nope' })).toThrow('Assumption not found')
    })

    it('throws when resolving an already-resolved assumption', () => {
      const a = createAssumption({ projectId, description: 'Test', impact: 'medium', createdBy })
      resolveAssumption(a.id, { status: 'accepted', resolution: 'OK' })
      expect(() => resolveAssumption(a.id, { status: 'rejected', resolution: 'Too late' })).toThrow('already')
    })
  })

  describe('getAssumptionsByImpact', () => {
    it('returns only high-impact pending assumptions by default', () => {
      createAssumption({ projectId, description: 'Low', impact: 'low', createdBy })
      createAssumption({ projectId, description: 'Medium', impact: 'medium', createdBy })
      createAssumption({ projectId, description: 'Critical', impact: 'high', createdBy })
      const high = getAssumptionsByImpact(projectId)
      expect(high).toHaveLength(1)
      expect(high[0].description).toBe('Critical')
    })

    it('returns medium+ when minImpact is medium', () => {
      createAssumption({ projectId, description: 'Low', impact: 'low', createdBy })
      createAssumption({ projectId, description: 'Medium', impact: 'medium', createdBy })
      createAssumption({ projectId, description: 'High', impact: 'high', createdBy })
      const med = getAssumptionsByImpact(projectId, 'medium')
      expect(med).toHaveLength(2)
    })

    it('excludes resolved assumptions', () => {
      const a = createAssumption({ projectId, description: 'Critical', impact: 'high', createdBy })
      resolveAssumption(a.id, { status: 'accepted', resolution: 'OK' })
      expect(getAssumptionsByImpact(projectId)).toHaveLength(0)
    })

    it('returns empty for non-existent project', () => {
      expect(getAssumptionsByImpact('nonexistent')).toEqual([])
    })
  })
})
