import { describe, expect, it, vi } from 'vitest'

import type { ProjectMemoryRow } from '@/db/schema'

import { renderMemoriesForPrompt } from './project-memory-service'

vi.mock('@/db/client', () => ({ db: {}, schema: {} }))

function memory(overrides: Partial<ProjectMemoryRow>): ProjectMemoryRow {
  return {
    id: 'pm_test',
    projectId: 'project_1',
    type: 'decision',
    content: 'AgentHub remains the runtime shell for the fused workflow.',
    source: 'user',
    sourceSessionId: null,
    relevanceScore: 1,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

describe('project-memory-service renderMemoriesForPrompt', () => {
  it('includes memory XML with type, source, label, and content', () => {
    const rendered = renderMemoriesForPrompt([
      memory({ type: 'decision', source: 'user' }),
      memory({
        id: 'pm_lesson',
        type: 'lesson',
        source: 'retro',
        content: 'Provider smoke is gated by environment configuration.',
      }),
    ])

    expect(rendered).toContain('<project_memory>')
    expect(rendered).toContain(
      '<memory type="decision" source="user" label="决策">AgentHub remains the runtime shell for the fused workflow.</memory>',
    )
    expect(rendered).toContain(
      '<memory type="lesson" source="retro" label="教训">Provider smoke is gated by environment configuration.</memory>',
    )
    expect(rendered).toContain('</project_memory>')
  })

  it('returns an empty string when there are no memories', () => {
    expect(renderMemoriesForPrompt([])).toBe('')
  })
})
