import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { MeshDiscoveryService } from '../discovery'
import type { MeshClient } from '../mesh-client'
import { MeshRouter } from '../mesh-router'
import type { MeshNodeInfo } from '../types'
import type { RunArgs } from '@/server/agent-runner-types'

// ─── Helpers ────────────────────────────────────────────────

function mockPeer(nodeId: string, status: MeshNodeInfo['status'] = 'online'): MeshNodeInfo {
  return { nodeId, host: '127.0.0.1', port: 3001, capabilities: [], status, lastSeen: Date.now() }
}

function mockDiscovery(peers: MeshNodeInfo[]): MeshDiscoveryService {
  return {
    getPeers: vi.fn(() => peers),
    getPeer: vi.fn((id: string) => peers.find((p) => p.nodeId === id)),
    start: vi.fn(),
    stop: vi.fn(),
    onPeerDiscovered: vi.fn(() => () => {}),
    onPeerLost: vi.fn(() => () => {}),
  } as unknown as MeshDiscoveryService
}

function mockClient(): MeshClient {
  return {
    registerNode: vi.fn(),
    unregisterNode: vi.fn(),
    listNodes: vi.fn(() => []),
    invoke: vi.fn(),
  } as unknown as MeshClient
}

const sampleTask: RunArgs = {
  agentId: 'ag_test',
  conversationId: 'conv_1',
  triggerMessageId: 'msg_1',
}

// ─── Tests ──────────────────────────────────────────────────

describe('MeshRouter', () => {
  let router: MeshRouter

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  describe('route()', () => {
    it('returns "local" when there are no peers (MESH_ENABLED=false equivalent)', () => {
      const discovery = mockDiscovery([])
      router = new MeshRouter({ client: mockClient(), discovery })
      expect(router.route(sampleTask)).toBe('local')
    })

    it('returns "local" when all peers are offline/unreachable', () => {
      const discovery = mockDiscovery([
        mockPeer('peer-1', 'offline'),
        mockPeer('peer-2', 'unreachable'),
      ])
      router = new MeshRouter({ client: mockClient(), discovery })
      expect(router.route(sampleTask)).toBe('local')
    })

    it('returns the first online peer nodeId when a match exists', () => {
      const peers = [
        mockPeer('peer-alpha', 'online'),
        mockPeer('peer-beta', 'online'),
      ]
      const discovery = mockDiscovery(peers)
      router = new MeshRouter({ client: mockClient(), discovery })
      expect(router.route(sampleTask)).toBe('peer-alpha')
    })
  })

  describe('canHandle()', () => {
    it('returns false when route() returns local', () => {
      const discovery = mockDiscovery([])
      router = new MeshRouter({ client: mockClient(), discovery })
      expect(router.canHandle(sampleTask)).toBe(false)
    })

    it('returns true when route() returns a remote peer nodeId', () => {
      const peers = [mockPeer('peer-ok', 'online')]
      const discovery = mockDiscovery(peers)
      router = new MeshRouter({ client: mockClient(), discovery })
      expect(router.canHandle(sampleTask)).toBe(true)
    })
  })

  describe('execute()', () => {
    it('throws when route() returns local (no peer available)', async () => {
      const discovery = mockDiscovery([])
      router = new MeshRouter({ client: mockClient(), discovery })
      await expect(router.execute(sampleTask)).rejects.toThrow('no remote peer available')
    })

    it('throws when execute() target peer is not found by getPeer()', async () => {
      const peers = [mockPeer('ghost-peer', 'online')]
      const discovery = mockDiscovery(peers)
      // route() returns 'ghost-peer', but getPeer returns undefined
      discovery.getPeer = vi.fn(() => undefined)
      router = new MeshRouter({ client: mockClient(), discovery })
      await expect(router.execute(sampleTask)).rejects.toThrow('unknown peer')
    })

    it('invokes the remote peer via MeshClient.invoke()', async () => {
      const client = mockClient()
      const peers = [mockPeer('peer-remote', 'online')]
      const discovery = mockDiscovery(peers)
      vi.mocked(client.invoke).mockResolvedValueOnce([])
      router = new MeshRouter({ client, discovery })

      const result = await router.execute(sampleTask)

      expect(client.invoke).toHaveBeenCalledTimes(1)
      expect(client.invoke).toHaveBeenCalledWith(
        'peer-remote',
        expect.objectContaining({
          agentId: 'ag_test',
          conversationId: 'conv_1',
          prompt: '',
        }),
      )
      expect(result).toEqual([])
    })
  })
})

describe('MeshDiscoveryService', () => {
  // Import the real class for lifecycle tests
  // We use dynamic import to avoid hoisting issues
  async function createDiscovery() {
    const { MeshDiscoveryService: RealDiscovery } = await import('../discovery')
    return RealDiscovery
  }

  it('start() seeds peers from config and begins heartbeat', async () => {
    const Disc = await createDiscovery()
    const discovery = new Disc({
      configs: [
        { id: 'node-a', host: '10.0.0.1', port: 3000 },
        { id: 'node-b', host: '10.0.0.2', port: 3000 },
      ],
      heartbeatIntervalMs: 50_000,
    })

    expect(discovery.getPeers()).toHaveLength(0)

    discovery.start()
    const peers = discovery.getPeers()
    expect(peers).toHaveLength(2)
    expect(peers.map((p) => p.nodeId).sort()).toEqual(['node-a', 'node-b'])
    expect(peers.every((p) => p.status === 'online')).toBe(true)

    discovery.stop()
  })

  it('stop() clears peers and clears heartbeat timer', async () => {
    const Disc = await createDiscovery()
    const discovery = new Disc({
      configs: [{ id: 'node-x', host: '10.0.0.3', port: 3000 }],
    })
    discovery.start()
    expect(discovery.getPeers()).toHaveLength(1)

    discovery.stop()
    expect(discovery.getPeers()).toHaveLength(0)
  })

  it('marks peers as unreachable after heartbeat timeout', async () => {
    vi.useFakeTimers()

    const Disc = await createDiscovery()
    // Use a very short heartbeat interval for testing
    const discovery = new Disc({
      configs: [{ id: 'node-z', host: '10.0.0.4', port: 3000 }],
      heartbeatIntervalMs: 10, // 10ms heartbeat
    })

    // Manually set lastSeen to simulate a stale peer (10ms in the past)
    discovery.start()
    const peer = discovery.getPeer('node-z')!
    peer.lastSeen = Date.now() - 10

    // Advance time past stale threshold (3 × 10ms = 30ms) but before removal (6 × 10 = 60ms)
    // At t=40ms: elapsed = 40 + 10 = 50 (stale ✓, removal ✗)
    vi.advanceTimersByTime(40)

    // The timer should have fired; status should now be unreachable
    const stalePeer = discovery.getPeer('node-z')
    expect(stalePeer?.status).toBe('unreachable')

    discovery.stop()
    vi.useRealTimers()
  })

  it('fires onPeerDiscovered callback when a new peer is seeded', async () => {
    const Disc = await createDiscovery()
    const handler = vi.fn()
    const discovery = new Disc({
      configs: [{ id: 'node-c', host: '10.0.0.5', port: 3000 }],
    })

    discovery.onPeerDiscovered(handler)
    discovery.start()

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'node-c', status: 'online' }),
    )

    discovery.stop()
  })

  it('fires onPeerLost callback when a peer becomes unreachable', async () => {
    vi.useFakeTimers()

    const Disc = await createDiscovery()
    const lostHandler = vi.fn()
    const discovery = new Disc({
      configs: [{ id: 'node-d', host: '10.0.0.6', port: 3000 }],
      heartbeatIntervalMs: 10,
    })

    discovery.onPeerLost(lostHandler)
    discovery.start()

    const peer = discovery.getPeer('node-d')!
    Object.defineProperty(peer, 'lastSeen', { value: 0 })

    vi.advanceTimersByTime(100)

    expect(lostHandler).toHaveBeenCalledWith('node-d')

    discovery.stop()
    vi.useRealTimers()
  })
})
