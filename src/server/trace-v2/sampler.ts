export type SampleDecision = 'sample' | 'drop' | 'force';

export interface SamplerConfig {
  /** Base sample rate (0.0 – 1.0). Defaults to TRACE_SAMPLE_RATE env var or 1.0. */
  baseRate: number;
  /** High-traffic threshold: spans/sec above which adaptive downsampling kicks in. */
  highTrafficThreshold: number;
  /** Low-traffic threshold: spans/sec below which full sampling is restored. */
  lowTrafficThreshold: number;
  /** Maximum downsampling divisor when traffic is highest. */
  maxDownsampleDivisor: number;
}

const DEFAULT_CONFIG: SamplerConfig = {
  baseRate: parseFloat(process.env.TRACE_SAMPLE_RATE ?? '1.0'),
  highTrafficThreshold: 100,   // 100 spans/sec = high traffic
  lowTrafficThreshold: 10,     // 10 spans/sec = low traffic
  maxDownsampleDivisor: 10,    // at most 1/10 sampling
};

/**
 * AdaptiveSampler — dynamically adjusts trace sampling rate based on traffic volume.
 *
 * - Low traffic (< lowTrafficThreshold sp/s): full sampling (baseRate).
 * - High traffic (> highTrafficThreshold sp/s): downsampling by divisor.
 * - Errors & slow requests (>3σ from running mean) always force-sample.
 * - Env var TRACE_SAMPLE_RATE overrides baseRate.
 */
export class AdaptiveSampler {
  private config: SamplerConfig;
  private spanCount = 0;
  private windowStart = Date.now();
  private durations: number[] = [];
  private durationMean = 0;
  private durationStd = 0;
  private readonly windowMs = 10_000; // traffic window (10s)

  constructor(config?: Partial<SamplerConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /** Reset internal counters (e.g. after flushing). */
  reset(): void {
    this.spanCount = 0;
    this.windowStart = Date.now();
    this.durations = [];
    this.durationMean = 0;
    this.durationStd = 0;
  }

  /** Get the effective sample rate based on current traffic. */
  getEffectiveRate(): number {
    // Don't adapt until we have enough data to estimate traffic reliably;
    // a near-zero elapsed time (e.g. first call after construction) would
    // produce an infinite rate and erroneously trigger downsampling.
    if (this.spanCount < this.config.highTrafficThreshold) {
      return this.config.baseRate;
    }

    const elapsed = (Date.now() - this.windowStart) / 1000;
    const rate = elapsed > 0 ? this.spanCount / elapsed : 0;

    if (rate <= this.config.lowTrafficThreshold) {
      return this.config.baseRate;
    }
    if (rate >= this.config.highTrafficThreshold) {
      const factor = Math.min(
        this.config.maxDownsampleDivisor,
        Math.ceil(rate / this.config.highTrafficThreshold),
      );
      return Math.max(0.01, this.config.baseRate / factor);
    }
    // Linear interpolation between low and high thresholds
    const t = (rate - this.config.lowTrafficThreshold) /
      (this.config.highTrafficThreshold - this.config.lowTrafficThreshold);
    return this.config.baseRate * (1 - t * 0.5);
  }

  /** Decide whether to sample a span. Returns true = keep, false = drop. */
  shouldSample(span: { duration?: number; status?: string; error?: string }): boolean {
    this.spanCount++;

    // Force-sample errors
    if (span.status === 'ERROR' || span.error) {
      return true;
    }

    // Force-sample slow requests (>3σ above mean)
    if (span.duration !== undefined && this.durationStd > 0) {
      const threshold = this.durationMean + 3 * this.durationStd;
      if (span.duration > threshold) {
        return true;
      }
    }

    // Track duration for statistics (exponential moving average)
    if (span.duration !== undefined) {
      this.durations.push(span.duration);
    }

    const effectiveRate = this.getEffectiveRate();
    if (effectiveRate >= 1.0) return true;

    return Math.random() < effectiveRate;
  }

  /** Periodic window refresh — call every ~10s to recompute traffic stats. */
  tick(): void {
    if (this.durations.length > 0) {
      const n = this.durations.length;
      const sum = this.durations.reduce((a, b) => a + b, 0);
      this.durationMean = sum / n;
      const variance = this.durations.reduce((s, d) => s + (d - this.durationMean) ** 2, 0) / n;
      this.durationStd = Math.sqrt(variance);
    }

    // Reset traffic counter for next window
    this.spanCount = 0;
    this.windowStart = Date.now();
    this.durations = [];
  }

  /** Update config at runtime. */
  updateConfig(config: Partial<SamplerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /** Read current config (for inspection / UI). */
  getConfig(): Readonly<SamplerConfig> {
    return { ...this.config };
  }
}
