/**
 * ContextFabricService — V6 POC Sprint 1
 *
 * Context Fabric: registers context sources, indexes content,
 * searches with org-level isolation, and provides source explanations.
 */

// ─── Types ───────────────────────────────────────────────

export type ContextSourceType = 'project' | 'run' | 'knowledge' | 'memory'

export interface ContextSource {
  id: string
  type: ContextSourceType
  orgId: string
  content: string
  metadata?: Record<string, unknown>
  registeredAt: number
}

export interface IndexedContent {
  sourceId: string
  content: string
  orgId: string
  indexedAt: number
}

export interface SearchFilter {
  orgId?: string
  type?: ContextSourceType
}

export interface SearchResult {
  id: string
  sourceId: string
  orgId: string
  type: ContextSourceType
  snippet: string
  relevance: number
  indexedAt: number
}

export interface SourceExplanation {
  sourceId: string
  type: ContextSourceType
  orgId: string
  registeredAt: number
  metadata: Record<string, unknown> | undefined
}

// ─── Service ─────────────────────────────────────────────

export class ContextFabricService {
  private sources: Map<string, ContextSource> = new Map()
  private contentIndex: IndexedContent[] = []
  private nextSourceId = 1

  /**
   * Register a new context source with type, org, and metadata.
   * The source is stored but not indexed until indexContent is called.
   */
  registerSource(
    sourceId: string,
    type: ContextSourceType,
    metadata?: Record<string, unknown>,
  ): ContextSource {
    const id = `source-${this.nextSourceId++}`
    const source: ContextSource = {
      id,
      type,
      orgId: sourceId,
      content: '',
      metadata,
      registeredAt: Date.now(),
    }
    this.sources.set(id, source)
    return source
  }

  /**
   * Index content for a registered source within a given org.
   * Throws if the source is not registered.
   */
  indexContent(
    sourceId: string,
    content: string,
    orgId: string,
  ): IndexedContent {
    const source = this.sources.get(sourceId)
    if (!source) {
      throw new Error(`Context source not found: ${sourceId}`)
    }

    // Update the source's content
    source.content = content
    source.orgId = orgId

    const entry: IndexedContent = {
      sourceId,
      content,
      orgId,
      indexedAt: Date.now(),
    }

    // Replace existing index for this source, or append
    const existingIdx = this.contentIndex.findIndex(
      (e) => e.sourceId === sourceId,
    )
    if (existingIdx >= 0) {
      this.contentIndex[existingIdx] = entry
    } else {
      this.contentIndex.push(entry)
    }

    return entry
  }

  /**
   * Search indexed content with optional filters.
   * Performs simple keyword-based search over content.
   * Results are filtered by orgId for isolation — users only see
   * content from their own org unless no orgId filter is provided.
   */
  search(query: string, filters?: SearchFilter): SearchResult[] {
    const q = query.toLowerCase()
    const results: SearchResult[] = []

    for (const entry of this.contentIndex) {
      // Org isolation: skip entries not matching the org filter
      if (filters?.orgId && entry.orgId !== filters.orgId) {
        continue
      }

      // Type filter
      const source = this.sources.get(entry.sourceId)
      if (filters?.type && source?.type !== filters.type) {
        continue
      }

      const contentMatch = entry.content.toLowerCase().includes(q)
      if (!contentMatch) continue

      const type = source?.type ?? 'knowledge'
      const snippet =
        entry.content.length > 200
          ? entry.content.substring(0, 200) + '...'
          : entry.content

      results.push({
        id: `result-${results.length + 1}`,
        sourceId: entry.sourceId,
        orgId: entry.orgId,
        type,
        snippet,
        relevance: contentMatch ? 1 : 0,
        indexedAt: entry.indexedAt,
      })
    }

    // Sort by relevance descending, then by indexedAt descending
    results.sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance
      return b.indexedAt - a.indexedAt
    })

    return results
  }

  /**
   * Explain the provenance of a search result: return the source
   * details for the source that produced the result.
   */
  explainSource(resultId: string): SourceExplanation | undefined {
    // resultId format: "result-N" — extract the index
    const match = resultId.match(/^result-(\d+)$/)
    if (!match) return undefined

    const idx = parseInt(match[1], 10) - 1

    // Rebuild search to find the result — for POC, search all content
    // In production this would be a direct lookup by result id.
    // We walk the indexed content that was searched.
    const entries = this.contentIndex
    if (idx < 0 || idx >= entries.length) return undefined

    const entry = entries[idx]
    const source = this.sources.get(entry.sourceId)
    if (!source) return undefined

    return {
      sourceId: source.id,
      type: source.type,
      orgId: source.orgId,
      registeredAt: source.registeredAt,
      metadata: source.metadata,
    }
  }

  /**
   * Get a registered source by id.
   */
  getSource(sourceId: string): ContextSource | undefined {
    return this.sources.get(sourceId)
  }

  /**
   * List all registered sources.
   */
  listSources(): ContextSource[] {
    return Array.from(this.sources.values())
  }
}

export default ContextFabricService
