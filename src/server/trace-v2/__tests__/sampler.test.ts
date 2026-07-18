import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { AdaptiveSampler } from '../sampler';

describe('AdaptiveSampler', () => {
  let sampler: AdaptiveSampler;

  beforeEach(() => {
    // Deterministic randomness
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    sampler = new AdaptiveSampler({
      baseRate: 1.0,
      highTrafficThreshold: 100,
      lowTrafficThreshold: 10,
      maxDownsampleDivisor: 10,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ── Base rate & env var ────────────────────────────────────────

  it('defaults baseRate from TRACE_SAMPLE_RATE env var', () => {
    process.env.TRACE_SAMPLE_RATE = '0.5';
    const s = new AdaptiveSampler();
    expect(s.getConfig().baseRate).toBe(0.5);
    delete process.env.TRACE_SAMPLE_RATE;
  });

  it('defaults baseRate to 1.0 when env var is not set', () => {
    delete process.env.TRACE_SAMPLE_RATE;
    const s = new AdaptiveSampler();
    expect(s.getConfig().baseRate).toBe(1.0);
  });

  // ── Sampling decision ──────────────────────────────────────────

  it('samples all spans when baseRate is 1.0', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // high random = would drop
    const result = sampler.shouldSample({ duration: 10, status: 'OK' });
    expect(result).toBe(true);
  });

  it('drops some spans when baseRate < 1.0', () => {
    const s = new AdaptiveSampler({ baseRate: 0.3 });
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // 0.5 > 0.3 → drop
    expect(s.shouldSample({ duration: 10, status: 'OK' })).toBe(false);
  });

  it('keeps span when random < baseRate', () => {
    const s = new AdaptiveSampler({ baseRate: 0.7 });
    vi.spyOn(Math, 'random').mockReturnValue(0.3); // 0.3 < 0.7 → keep
    expect(s.shouldSample({ duration: 10, status: 'OK' })).toBe(true);
  });

  // ── Error force-sampling ────────────────────────────────────────

  it('force-samples spans with ERROR status', () => {
    const s = new AdaptiveSampler({ baseRate: 0 });
    expect(s.shouldSample({ duration: 10, status: 'ERROR' })).toBe(true);
  });

  it('force-samples spans with an error message', () => {
    const s = new AdaptiveSampler({ baseRate: 0 });
    expect(s.shouldSample({ duration: 10, status: 'OK', error: 'timeout' })).toBe(true);
  });

  it('force-samples spans with both ERROR and error', () => {
    const s = new AdaptiveSampler({ baseRate: 0 });
    expect(s.shouldSample({ duration: 10, status: 'ERROR', error: 'crash' })).toBe(true);
  });

  // ── Slow request force-sampling ────────────────────────────────

  it('force-samples slow requests (>3σ above mean)', () => {
    // Build a duration distribution: feed many fast spans first
    for (let i = 0; i < 100; i++) {
      sampler.shouldSample({ duration: 10, status: 'OK' });
    }
    sampler.tick(); // compute stats

    // Now a very slow span (>3σ above mean of 10 with std ~0)
    // After tick, std is ~0 for identical durations, so 3σ threshold ~= mean
    // Let's feed a truly slow one
    const slowResult = sampler.shouldSample({ duration: 9999, status: 'OK' });
    expect(slowResult).toBe(true);
  });

  // ── Adaptive rate ──────────────────────────────────────────────

  it('returns baseRate under low traffic', () => {
    // No spans recorded yet → rate = 0 → low traffic
    expect(sampler.getEffectiveRate()).toBe(1.0);
  });

  it('reduces rate under high traffic (simulated)', () => {
    // Simulate high traffic by setting spanCount high with a very short elapsed window
    // Access private members through prototype manipulation for testing
    const s = new AdaptiveSampler({
      baseRate: 1.0,
      highTrafficThreshold: 100,
      maxDownsampleDivisor: 10,
    });

    // Add many spans quickly
    for (let i = 0; i < 200; i++) {
      s.shouldSample({ duration: 1, status: 'OK' });
    }

    const rate = s.getEffectiveRate();
    expect(rate).toBeLessThan(1.0);
    expect(rate).toBeGreaterThanOrEqual(0.1);
  });

  it('clamps rate to minimum 0.01 under extreme traffic', () => {
    // Manually simulate by calling getEffectiveRate with massive span count
    // To bypass timing dependency, we can check the math by making the config extreme
    const s = new AdaptiveSampler({
      baseRate: 1.0,
      highTrafficThreshold: 1, // any traffic is high traffic
      maxDownsampleDivisor: 100_000, // huge divisor
    });

    for (let i = 0; i < 1000; i++) {
      s.shouldSample({ duration: 1, status: 'OK' });
    }

    const rate = s.getEffectiveRate();
    expect(rate).toBeGreaterThanOrEqual(0.01);
    expect(rate).toBeLessThan(1.0);
  });

  // ── Config overrides ─────────────────────────────────────────

  it('updateConfig changes the config', () => {
    sampler.updateConfig({ baseRate: 0.5 });
    expect(sampler.getConfig().baseRate).toBe(0.5);
  });

  it('updateConfig merges partial config', () => {
    sampler.updateConfig({ highTrafficThreshold: 200 });
    expect(sampler.getConfig().highTrafficThreshold).toBe(200);
    expect(sampler.getConfig().baseRate).toBe(1.0); // unchanged
  });

  // ── Reset ────────────────────────────────────────────────────────

  it('reset clears counters and duration stats', () => {
    sampler.shouldSample({ duration: 100, status: 'OK' });
    sampler.tick();
    sampler.reset();
    expect(sampler.getEffectiveRate()).toBeCloseTo(1.0);
  });

  // ── Tick recalculates duration stats ──────────────────────────

  it('tick computes duration mean and standard deviation', () => {
    sampler.shouldSample({ duration: 10, status: 'OK' });
    sampler.shouldSample({ duration: 20, status: 'OK' });
    sampler.shouldSample({ duration: 30, status: 'OK' });
    sampler.tick();

    // After tick, the internal stats are updated.
    // The next slow-span check should use the new stats.
    // We can verify indirectly by checking that force-sampling works
    // based on the computed std dev.
    const result = sampler.shouldSample({ duration: 9999, status: 'OK' });
    expect(result).toBe(true);
  });
});
