import { describe, expect, it } from 'vitest'

import { summarizeArtifactStoreGate } from '@/server/artifact-store-gate'

describe('summarizeArtifactStoreGate', () => {
  it('reports readable store stats and wiring checks', () => {
    const summary = summarizeArtifactStoreGate([
      {
        id: 'art_1',
        conversationId: 'conv_1',
        conversationTitle: 'Conversation A',
        type: 'document',
        title: 'Spec A',
        version: 1,
        parentArtifactId: null,
        createdByAgentId: 'ag_pm',
        createdAt: 1000,
      },
      {
        id: 'art_2',
        conversationId: 'conv_1',
        conversationTitle: 'Conversation A',
        type: 'document',
        title: 'Spec A',
        version: 2,
        parentArtifactId: 'art_1',
        createdByAgentId: 'ag_pm',
        createdAt: 2000,
      },
      {
        id: 'art_3',
        conversationId: 'conv_2',
        conversationTitle: 'Conversation B',
        type: 'ppt',
        title: 'Deck B',
        version: 1,
        parentArtifactId: null,
        createdByAgentId: 'ag_frontend',
        createdAt: 1500,
      },
    ])

    expect(summary.totalArtifacts).toBe(3)
    expect(summary.versionedArtifacts).toBe(1)
    expect(summary.versionChains).toBe(1)
    expect(summary.typeCounts).toEqual([
      { type: 'document', count: 2 },
      { type: 'ppt', count: 1 },
    ])
    expect(summary.latestArtifact?.id).toBe('art_2')
    expect(summary.checks.find((check) => check.id === 'artifact-index')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'artifact-versioning')?.status).toBe('pass')
    expect(summary.checks.find((check) => check.id === 'artifact-surface')?.status).toBe('pass')
  })
})
