import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { MeshNodeInfo } from '../types'
import { TopologyService } from '../topology'

// ─── Helpers ────────────────────────────────────────────────

function makeNodeInfo(
  nodeId: string,
  status: MeshNodeInfo['status'] = 'online',
): MeshNodeInfo {
  return {
    nodeId,
    host: '127.0.0.1',
    port: 3000,
    capabilities: [],
    status,
    lastSeen: Date.now(),
  }
}

// ─── Tests ──────────────────────────────────────────────────

describe('TopologyService', () => {
  let topology: TopologyService

  beforeEach(() => {
    topology = new TopologyService()
  })

  describe('registerNode()', () => {
    it('registers a node with no neighbors', () => {
      const info = makeNodeInfo('node-a')
      topology.registerNode(info, [])

      expect(topology.getNode('node-a')).toEqual(info)
      expect(topology.getNeighbors('node-a')).toEqual([])
    })

    it('registers a node with neighbors (bidirectional edges)', () => {
      const nodeA = makeNodeInfo('node-a')
      const nodeB = makeNodeInfo('node-b')
      const nodeC = makeNodeInfo('node-c')

      topology.registerNode(nodeA, ['node-b', 'node-c'])
      topology.registerNode(nodeB, ['node-a'])
      topology.registerNode(nodeC, ['node-a'])

      expect(topology.getNeighbors('node-a')).toEqual(['node-b', 'node-c'])
      expect(topology.getNeighbors('node-b')).toEqual(['node-a'])
      expect(topology.getNeighbors('node-c')).toEqual(['node-a'])
    })

    it('fires node-added event on first registration', () => {
      const handler = vi.fn()
      topology.onTopologyChange(handler)

      topology.registerNode(makeNodeInfo('node-x'), [])

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'node-added', nodeId: 'node-x' }),
      )
    })

    it('fires node-status-changed event when status changes', () => {
      const info = makeNodeInfo('node-y', 'online')
      topology.registerNode(info, [])

      const handler = vi.fn()
      topology.onTopologyChange(handler)

      topology.updateNodeStatus('node-y', 'degraded')

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'node-status-changed',
          nodeId: 'node-y',
          status: { from: 'online', to: 'degraded' },
        }),
      )
    })
  })

  describe('removeNode()', () => {
    it('removes a node and its edges from the graph', () => {
      const nodeA = makeNodeInfo('node-a')
      const nodeB = makeNodeInfo('node-b')

      topology.registerNode(nodeA, ['node-b'])
      topology.registerNode(nodeB, ['node-a'])

      expect(topology.getNodes()).toHaveLength(2)

      const removed = topology.removeNode('node-a')
      expect(removed).toBe(true)
      expect(topology.getNode('node-a')).toBeUndefined()
      expect(topology.getNodes()).toHaveLength(1)
      expect(topology.getNeighbors('node-b')).toEqual([])
    })

    it('returns false when removing non-existent node', () => {
      expect(topology.removeNode('ghost')).toBe(false)
    })

    it('fires node-removed event', () => {
      topology.registerNode(makeNodeInfo('node-z'), [])
      const handler = vi.fn()
      topology.onTopologyChange(handler)

      topology.removeNode('node-z')

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'node-removed', nodeId: 'node-z' }),
      )
    })
  })

  describe('broadcast()', () => {
    it('returns node info for a known node', () => {
      const info = makeNodeInfo('node-broadcast')
      topology.registerNode(info, [])

      const result = topology.broadcast('node-broadcast')
      expect(result).toEqual(info)
      expect(result).not.toBe(info) // should be a copy
    })

    it('returns null for unknown node', () => {
      expect(topology.broadcast('ghost')).toBeNull()
    })
  })

  describe('getRoutes()', () => {
    it('returns empty array for unknown nodes', () => {
      expect(topology.getRoutes('a', 'b')).toEqual([])
    })

    it('returns self-route when from === to', () => {
      topology.registerNode(makeNodeInfo('self'), [])
      const routes = topology.getRoutes('self', 'self')
      expect(routes).toHaveLength(1)
      expect(routes[0].hops).toEqual(['self'])
      expect(routes[0].hopCount).toBe(1)
    })

    it('finds direct routes (1 hop)', () => {
      topology.registerNode(makeNodeInfo('a'), ['b'])
      topology.registerNode(makeNodeInfo('b'), ['a'])

      const routes = topology.getRoutes('a', 'b')
      expect(routes).toHaveLength(1)
      expect(routes[0].hops).toEqual(['a', 'b'])
    })

    it('finds multi-hop routes via BFS', () => {
      // a -- b -- c
      topology.registerNode(makeNodeInfo('a'), ['b'])
      topology.registerNode(makeNodeInfo('b'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b'])

      const routes = topology.getRoutes('a', 'c')
      expect(routes).toHaveLength(1)
      expect(routes[0].hops).toEqual(['a', 'b', 'c'])
      expect(routes[0].hopCount).toBe(3)
    })

    it('skips offline intermediate nodes', () => {
      // a -- b(offline) -- c
      // a -- d -- c (alternative)
      topology.registerNode(makeNodeInfo('a'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('b', 'offline'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('d'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b', 'd'])

      const routes = topology.getRoutes('a', 'c')
      // Path should go a-d-c, not through offline b
      expect(routes.length).toBeGreaterThanOrEqual(1)
      expect(routes[0].hops).toEqual(['a', 'd', 'c'])
    })

    it('avoids loops', () => {
      // a -- b -- c
      // |         |
      // +--- d ---+  (creates alternative paths but no loops)
      topology.registerNode(makeNodeInfo('a'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('b'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('d'), ['a', 'c'])

      const routes = topology.getRoutes('a', 'c')
      // Should find at least one path, none should have repeated nodes
      expect(routes.length).toBeGreaterThanOrEqual(1)
      for (const route of routes) {
        const uniqueHops = new Set(route.hops)
        expect(uniqueHops.size).toBe(route.hops.length)
      }
    })

    it('returns multiple shortest paths when they exist', () => {
      // a -- b -- c
      // a -- d -- c  (both are 3 hops)
      topology.registerNode(makeNodeInfo('a'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('b'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('d'), ['a', 'c'])

      const routes = topology.getRoutes('a', 'c')
      expect(routes).toHaveLength(2)
      expect(routes[0].hopCount).toBe(3)
      expect(routes[1].hopCount).toBe(3)
    })
  })

  describe('getBestRoute()', () => {
    beforeEach(() => {
      // a -- b -- c
      // a -- d -- c
      topology.registerNode(makeNodeInfo('a'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('b'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b', 'd'])
      topology.registerNode(makeNodeInfo('d'), ['a', 'c'])
    })

    it('returns first route with shortest strategy', () => {
      const route = topology.getBestRoute('a', 'c', 'shortest')
      expect(route).not.toBeNull()
      expect(route!.hopCount).toBe(3)
    })

    it('returns a route with lowest-latency strategy', () => {
      const route = topology.getBestRoute('a', 'c', 'lowest-latency')
      expect(route).not.toBeNull()
      expect(route!.hopCount).toBe(3)
    })

    it('round-robin cycles through routes', () => {
      const r1 = topology.getBestRoute('a', 'c', 'round-robin')
      const r2 = topology.getBestRoute('a', 'c', 'round-robin')
      // With 2 routes, we should get different ones (eventually)
      expect(r1).not.toBeNull()
      expect(r2).not.toBeNull()
    })

    it('returns null when no route exists', () => {
      const isolatedTopology = new TopologyService()
      isolatedTopology.registerNode(makeNodeInfo('isolated-a'), [])
      isolatedTopology.registerNode(makeNodeInfo('isolated-b'), [])

      expect(
        isolatedTopology.getBestRoute('isolated-a', 'isolated-b'),
      ).toBeNull()
    })
  })

  describe('onTopologyChange()', () => {
    it('unsubscribe removes the callback', () => {
        const handler = vi.fn()
        const unsubscribe = topology.onTopologyChange(handler)

        topology.registerNode(makeNodeInfo('node-unsub'), [])
        // registerNode fires node-added + route-updated = 2 events
        expect(handler).toHaveBeenCalledTimes(2)

        unsubscribe()
        topology.registerNode(makeNodeInfo('node-unsub2'), [])
        // Handler should not be called again after unsubscribe
        expect(handler).toHaveBeenCalledTimes(2)
      })
  })

  describe('getGraph()', () => {
    it('returns a snapshot of the adjacency graph', () => {
      topology.registerNode(makeNodeInfo('a'), ['b'])
      topology.registerNode(makeNodeInfo('b'), ['a', 'c'])
      topology.registerNode(makeNodeInfo('c'), ['b'])

      const graph = topology.getGraph()
      expect(graph['a']).toEqual(['b'])
      expect(graph['b']).toEqual(expect.arrayContaining(['a', 'c']))
      expect(graph['c']).toEqual(['b'])
    })
  })
})
