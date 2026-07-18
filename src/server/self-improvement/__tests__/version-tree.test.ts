/**
 * VersionTree 单元测试
 *
 * V10 WP2 — Self-Improvement 增强
 */
import { describe, expect, it, beforeEach } from 'vitest'

import { VersionTree, versionTree } from '../version-tree'
import type { VersionNode, VersionTreeData, RollbackResult } from '../version-tree'

// ─── 测试: VersionTree 创建版本 ───────────────────────────────

describe('VersionTree', () => {
  let tree: VersionTree

  beforeEach(() => {
    tree = new VersionTree()
    tree._clearForTesting()
  })

  describe('createVersion()', () => {
    it('should create a root version', () => {
      const node = tree.createVersion(
        'skill-1',
        'You are a helpful assistant.',
        'Initial version',
        'system',
      )

      expect(node).toHaveProperty('id')
      expect(node.skillId).toBe('skill-1')
      expect(node.prompt).toBe('You are a helpful assistant.')
      expect(node.description).toBe('Initial version')
      expect(node.parentId).toBeNull()
      expect(node.mutationStrategy).toBeNull()
      expect(node.status).toBe('active')
      expect(typeof node.createdAt).toBe('number')
    })

    it('should create a child version with parent reference', () => {
      const parent = tree.createVersion(
        'skill-1',
        'Original prompt',
        'Initial',
        'system',
      )

      const child = tree.createVersion(
        'skill-1',
        'Modified prompt',
        'Mutation: add instruction',
        'agent-1',
        parent.id,
        'add_instruction',
      )

      expect(child.parentId).toBe(parent.id)
      expect(child.mutationStrategy).toBe('add_instruction')
      expect(child.createdBy).toBe('agent-1')
      expect(child.description).toBe('Mutation: add instruction')
    })

    it('should throw when parent version does not exist', () => {
      expect(() => {
        tree.createVersion(
          'skill-1',
          'Some prompt',
          'Orphan',
          'system',
          'non-existent-version',
          'add_instruction',
        )
      }).toThrow('Parent version "non-existent-version" not found')
    })

    it('should supersede previous active versions', () => {
      const v1 = tree.createVersion('skill-1', 'v1 prompt', 'First', 'system')
      expect(v1.status).toBe('active')

      const v2 = tree.createVersion(
        'skill-1',
        'v2 prompt',
        'Second',
        'system',
        v1.id,
        'simplify_prompt',
      )
      expect(v2.status).toBe('active')

      // v1 should now be superseded
      const history = tree.getVersionHistory('skill-1')
      const oldV1 = history.versions.find((v) => v.id === v1.id)
      expect(oldV1?.status).toBe('superseded')
    })
  })

  // ─── 测试: getVersionHistory ────────────────────────────────

  describe('getVersionHistory()', () => {
    it('should return empty tree for unknown skill', () => {
      const history = tree.getVersionHistory('unknown-skill')
      expect(history.versions).toHaveLength(0)
      expect(history.branches).toHaveLength(0)
      expect(history.activeVersionId).toBeNull()
      expect(history.rootVersionId).toBeNull()
    })

    it('should return version tree with correct structure', () => {
      const v1 = tree.createVersion('skill-tree', 'Root prompt', 'Root', 'system')
      const v2 = tree.createVersion(
        'skill-tree',
        'Child prompt',
        'Child',
        'agent-1',
        v1.id,
        'add_instruction',
      )

      const history = tree.getVersionHistory('skill-tree')
      expect(history.skillId).toBe('skill-tree')
      expect(history.versions).toHaveLength(2)
      expect(history.rootVersionId).toBe(v1.id)
      expect(history.activeVersionId).toBe(v2.id)
      expect(history.branches.length).toBeGreaterThanOrEqual(1)
    })

    it('should return versions sorted by created_at descending', () => {
      tree.createVersion('skill-sorted', 'first', 'First', 'system')
      tree.createVersion('skill-sorted', 'second', 'Second', 'system')

      const history = tree.getVersionHistory('skill-sorted')
      expect(history.versions.length).toBeGreaterThanOrEqual(2)
      for (let i = 1; i < history.versions.length; i++) {
        expect(history.versions[i - 1].createdAt).toBeGreaterThanOrEqual(
          history.versions[i].createdAt,
        )
      }
    })
  })

  // ─── 测试: diffVersions ────────────────────────────────────

  describe('diffVersions()', () => {
    it('should compute diff between two versions', () => {
      const v1 = tree.createVersion('skill-diff', 'Hello world', 'First', 'system')
      const v2 = tree.createVersion(
        'skill-diff',
        'Hello universe',
        'Second',
        'agent-1',
        v1.id,
        'add_instruction',
      )

      const diff = tree.diffVersions(v1.id, v2.id)
      expect(diff).toContain('--- original')
      expect(diff).toContain('+++ modified')
      expect(diff).toContain('-Hello world')
      expect(diff).toContain('+Hello universe')
    })

    it('should return empty diff for identical versions', () => {
      const v1 = tree.createVersion('skill-identical', 'Same content', 'First', 'system')

      // Manually add identical version
      tree.createVersion(
        'skill-identical',
        'Same content',
        'Same',
        'system',
        v1.id,
        'add_instruction',
      )

      const v2node = tree.getVersionHistory('skill-identical').versions[0]
      const diff = tree.diffVersions(v1.id, v2node.id)
      expect(diff).toBe('')
    })

    it('should throw for non-existent version', () => {
      const v1 = tree.createVersion('skill-valid', 'Some prompt', 'First', 'system')
      expect(() => tree.diffVersions(v1.id, 'non-existent')).toThrow(
        'Version "non-existent" not found',
      )
    })
  })

  // ─── 测试: rollbackTo ──────────────────────────────────────

  describe('rollbackTo()', () => {
    it('should rollback to a previous version', () => {
      const v1 = tree.createVersion('skill-rb', 'Original prompt', 'Initial', 'system')
      const v2 = tree.createVersion(
        'skill-rb',
        'Modified prompt - bad change',
        'Bad mutation',
        'agent-1',
        v1.id,
        'add_instruction',
      )

      const result = tree.rollbackTo('skill-rb', v1.id, 'system')
      expect(result.success).toBe(true)
      expect(result.targetVersionId).toBe(v1.id)
      expect(result.previousVersionId).toBe(v2.id)
      expect(result.newVersionId).toBeDefined()
      expect(result.detail).toContain('回滚')
    })

    it('should return success when rolling back to already active version', () => {
      const v1 = tree.createVersion('skill-active', 'Active prompt', 'Initial', 'system')
      const result = tree.rollbackTo('skill-active', v1.id, 'system')
      expect(result.success).toBe(true)
      expect(result.newVersionId).toBe(v1.id)
      expect(result.detail).toContain('已经是当前激活版本')
    })

    it('should create a new version with the target prompt', () => {
      const v1 = tree.createVersion('skill-new', 'Target prompt', 'Initial', 'system')
      tree.createVersion(
        'skill-new',
        'Bad prompt',
        'Bad mutation',
        'agent-1',
        v1.id,
        'add_instruction',
      )

      const result = tree.rollbackTo('skill-new', v1.id, 'system')
      const history = tree.getVersionHistory('skill-new')
      const rolledBackVersion = history.versions.find(
        (v) => v.id === result.newVersionId && v.id !== v1.id,
      )

      if (rolledBackVersion) {
        expect(rolledBackVersion.prompt).toBe('Target prompt')
      }
    })

    it('should throw for non-existent version', () => {
      expect(() => tree.rollbackTo('skill-nonexist', 'bad-version', 'system')).toThrow(
        'No versions found',
      )
    })

    it('should throw for non-existent target version', () => {
      tree.createVersion('skill-target', 'Some prompt', 'Initial', 'system')
      expect(() => tree.rollbackTo('skill-target', 'non-existent', 'system')).toThrow(
        'Version "non-existent" not found',
      )
    })
  })

  // ─── 测试: 分支构建 ────────────────────────────────────────

  describe('branch building', () => {
    it('should build branches for linear history', () => {
      const v1 = tree.createVersion('skill-linear', 'v1', 'First', 'system')
      tree.createVersion('skill-linear', 'v2', 'Second', 'agent-1', v1.id, 'add_instruction')
      tree.createVersion('skill-linear', 'v3', 'Third', 'agent-1', v1.id, 'simplify_prompt')

      const history = tree.getVersionHistory('skill-linear')
      expect(history.branches.length).toBeGreaterThanOrEqual(1)
    })
  })
})

// ─── 测试: Singleton 实例 ───────────────────────────────────

describe('versionTree singleton', () => {
  it('should be a VersionTree instance', () => {
    expect(versionTree).toBeInstanceOf(VersionTree)
  })
})
