import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MeshDiscoveryService } from '../discovery'

// ─── Helpers ────────────────────────────────────────────────

function createDiscovery(options?: {
  configs?: Array<{ id: string; host: string; port: number }>
  heartbeatIntervalMs?: number
}): MeshDiscoveryService {
  return new MeshDiscoveryService({
    configs: options?.configs ?? [],
    heartbeatIntervalMs: options?.heartbeatIntervalMs ?? 50_000,
  })
}

// ─── Tests ──────────────────────────────────────────────────

describe('MeshDiscoveryService — Health Checks', () => {
  let discovery: MeshDiscoveryService

  beforeEach(() => {
    vi.restoreAllMocks()
    discovery = createDiscovery({
      configs: [
        { id: 'node-a', host: '10.0.0.1', port: 3000 },
        { id: 'node-b', host: '10.0.0.2', port: 3000 },
        { id: 'node-c', host: '10.0.0.3', port: 3000 },
      ],
      heartbeatIntervalMs: 50_000,
    })
    discovery.start()
  })

  afterEach(() => {
    discovery.stop()
  })

  // ── Health Check Recording ─────────────────────────────

  describe('recordPingResult()', () => {
    it('keeps online status on successful ping', () => {
      discovery.recordPingResult('node-a', true, 5)
      expect(discovery.getPeer('node-a')?.status).toBe('online')
    })

    it('marks node as degraded after 2 consecutive failures', () => {
      // First failure
      discovery.recordPingResult('node-a', false)
      expect(discovery.getPeer('node-a')?.status).toBe('online') // still online after 1 failure

      // Second failure — crosses threshold
      discovery.recordPingResult('node-a', false)
      expect(discovery.getPeer('node-a')?.status).toBe('degraded')
    })

    it('marks node as degraded after 3 failures (tolerance test)', () => {
      discovery.recordPingResult('node-a', false)
      discovery.recordPingResult('node-a', false)
      discovery.recordPingResult('node-a', false)
      expect(discovery.getPeer('node-a')?.status).toBe('degraded')
    })

    it('resets degraded status on successful ping', () => {
      // Push to degraded
      discovery.recordPingResult('node-a', false)
      discovery.recordPingResult('node-a', false)
      expect(discovery.getPeer('node-a')?.status).toBe('degraded')

      // Recover
      discovery.recordPingResult('node-a', true, 3)
      expect(discovery.getPeer('node-a')?.status).toBe('online')
    })

    it('tracks latency on successful ping', () => {
      discovery.recordPingResult('node-a', true, 12)
      expect(discovery.getPeerLatency('node-a')).toBe(12)

      discovery.recordPingResult('node-a', true, 8)
      expect(discovery.getPeerLatency('node-a')).toBe(8)
    })
  })

  // ── Degraded / Restored Events ─────────────────────────

  describe('degraded/restored events', () => {
    it('fires onPeerDegraded when node becomes degraded', () => {
      const degradedHandler = vi.fn()
      discovery.onPeerDegraded(degradedHandler)

      discovery.recordPingResult('node-a', false)
      discovery.recordPingResult('node-a', false)

      expect(degradedHandler).toHaveBeenCalledWith('node-a')
    })

    it('fires onPeerRestored when node recovers from degraded', () => {
      const restoredHandler = vi.fn()

      // Make it degraded first
      discovery.recordPingResult('node-b', false)
      discovery.recordPingResult('node-b', false)
      expect(discovery.getPeer('node-b')?.status).toBe('degraded')

      discovery.onPeerRestored(restoredHandler)
      discovery.recordPingResult('node-b', true, 5)

      expect(restoredHandler).toHaveBeenCalledWith('node-b')
    })
  })

  // ── Latency tracking ──────────────────────────────────

  describe('getPeerLatency()', () => {
    it('returns undefined for unmeasured node', () => {
      expect(discovery.getPeerLatency('unknown')).toBeUndefined()
    })

    it('returns recorded latency', () => {
      discovery.recordPingResult('node-c', true, 42)
      expect(discovery.getPeerLatency('node-c')).toBe(42)
    })
  })
})

// ── Heartbeat & Auto-Removal ────────────────────────────────

describe('MeshDiscoveryService — Auto Removal', () => {
  it('auto-removes offline nodes after heartbeat removal threshold', () => {
    vi.useFakeTimers()

    const disc = createDiscovery({
      configs: [{ id: 'node-to-remove', host: '10.0.0.9', port: 3000 }],
      heartbeatIntervalMs: 10,
    })
    disc.start()

    // Set lastSeen well in the past (beyond removal threshold)
    const peer = disc.getPeer('node-to-remove')!
    peer.lastSeen = Date.now() - 100

    // Advance past removal threshold (6 × 10 = 60ms)
    vi.advanceTimersByTime(200)

    // Node should be removed entirely
    expect(disc.getPeer('node-to-remove')).toBeUndefined()

    disc.stop()
    vi.useRealTimers()
  })

  it('does not remove recently active peer', () => {
    vi.useFakeTimers()

    const disc = createDiscovery({
      configs: [{ id: 'node-active', host: '10.0.0.10', port: 3000 }],
      heartbeatIntervalMs: 50,
    })
    disc.start()

    // Peer was just added with lastSeen = now, so it should stay
    vi.advanceTimersByTime(100)
    expect(disc.getPeer('node-active')).toBeDefined()
    expect(disc.getPeer('node-active')?.status).toBe('online')

    disc.stop()
    vi.useRealTimers()
  })
})

// ── Edge Cases ────────────────────────────────────────────────

describe('MeshDiscoveryService — Edge Cases', () => {
  it('handles recordPingResult for unknown node gracefully', () => {
    const disc = createDiscovery()
    expect(() => disc.recordPingResult('ghost', true)).not.toThrow()
  })

  it('getPeerLatency is eventually consistent', () => {
    const disc = createDiscovery({
      configs: [{ id: 'latency-node', host: '10.0.0.7', port: 3000 }],
    })
    disc.start()
    disc.recordPingResult('latency-node', true, 100)
    expect(disc.getPeerLatency('latency-node')).toBe(100)

    disc.recordPingResult('latency-node', false)
    // latency should still be the last recorded value
    expect(disc.getPeerLatency('latency-node')).toBe(100)

    disc.stop()
  })
})
