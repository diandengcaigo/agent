/**
 * CausalityReplayService — Trace events, reconstruct causality graphs,
 * and replay runs for root-cause analysis.
 *
 * V6 POC Sprint 1: Causality Replay.
 */

// ─── Types ─────────────────────────────────────────────────

export interface TraceEvent {
  id: string
  runId: string
  type: string
  timestamp: string
  parentId?: string
  input?: Record<string, unknown>
  output?: Record<string, unknown>
}

export interface CausalityNode {
  id: string
  eventType: string
  children: CausalityNode[]
  duration: number
  status: 'success' | 'failure' | 'pending'
}

export interface CausalityGraph {
  rootId: string
  root: CausalityNode
  eventCount: number
}

// ─── Service ───────────────────────────────────────────────

export class CausalityReplayService {
  private readonly events = new Map<string, TraceEvent[]>()
  private readonly nodes = new Map<string, CausalityNode>()

  /**
   * Record a trace event. Stores it and builds the causality graph.
   */
  async recordEvent(event: TraceEvent): Promise<void> {
    const runEvents = this.events.get(event.runId) || []
    runEvents.push(event)
    this.events.set(event.runId, runEvents)

    const node: CausalityNode = {
      id: event.id,
      eventType: event.type,
      children: [],
      duration: 0,
      status: event.output && (event.output as any).error ? 'failure' : 'success',
    }
    this.nodes.set(event.id, node)

    if (event.parentId) {
      const parentNode = this.nodes.get(event.parentId)
      if (parentNode) {
        parentNode.children.push(node)
      }
    }
  }

  /**
   * Get the causality graph for a given run.
   */
  async getCausalityGraph(runId: string): Promise<CausalityGraph> {
    const runEvents = this.events.get(runId) || []
    if (runEvents.length === 0) {
      throw new Error(`No events found for runId: ${runId}`)
    }

    const rootEvent = runEvents.find((e) => !e.parentId)
    if (!rootEvent) {
      throw new Error(`No root event found for runId: ${runId}`)
    }

    const rootNode = this.nodes.get(rootEvent.id)
    if (!rootNode) {
      throw new Error(`Root node not found: ${rootEvent.id}`)
    }

    return {
      rootId: rootEvent.id,
      root: rootNode,
      eventCount: runEvents.length,
    }
  }

  /**
   * Replay a run by executing events sequentially.
   */
  async replayRun(runId: string): Promise<Record<string, unknown>[]> {
    const runEvents = this.events.get(runId) || []
    if (runEvents.length === 0) {
      throw new Error(`Scope replay failed: no events for ${runId}`)
    }

    const sorted = [...runEvents].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    )

    const outputs: Record<string, unknown>[] = []
    for (const event of sorted) {
      outputs.push(event.output ?? {})
    }
    return outputs
  }

  /**
   * Root-cause analysis.
   */
  async getFailureRoot(runId: string): Promise<{
    failureNode: CausalityNode
    rootCauseNode: CausalityNode | null
    path: CausalityNode[]
  }> {
    const runEvents = this.events.get(runId) || []
    if (runEvents.length === 0) {
      throw new Error(`No events for runId: ${runId}`)
    }

    const failedEvent = runEvents.find((e) => e.output && (e.output as any).error)
    if (!failedEvent) {
      throw new Error('No failure found in this run')
    }

    const failureNode = this.nodes.get(failedEvent.id)
    if (!failureNode) {
      throw new Error(`Failure node not found: ${failedEvent.id}`)
    }

    const path: CausalityNode[] = [failureNode]
    let current: CausalityNode = failureNode
    let rootCause: CausalityNode | null = null

    while (true) {
      const parentEvent = runEvents.find((e) => e.id === current.id && e.parentId)
      if (!parentEvent || !parentEvent.parentId) break

      const parentNode = this.nodes.get(parentEvent.parentId)
      if (!parentNode) break
      path.unshift(parentNode)
      current = parentNode
      rootCause = parentNode
    }

    return {
      failureNode,
      rootCauseNode: rootCause,
      path,
    }
  }
}
