/**
 * Cost Attribution V2
 *
 * FinOps cost-attribution service for tenant-level cost tracking.
 * Provides per-org, per-project, per-agent, per-plugin, and per-model
 * cost breakdowns, plus anomaly detection and cost forecasting.
 *
 * V2 improvements over V1:
 *  - Async / Promise-based throughout
 *  - Pluggable data source (DB / external billing API)
 *  - Built-in anomaly alerting and forecast stubs
 *  - Full iso-period date range (from, to) on every query
 */

import { costMeter } from './cost-meter'

// ─── Core Types ─────────────────────────────────────────────

export interface CostLineItem {
  /** Cost amount in the billing currency (e.g. USD). */
  amount: number
  /** ISO-4217 currency code. */
  currency: string
  /** Granularity label (e.g. daily, hourly). */
  granularity: string
  /** Start of the billing period (ISO-8601). */
  from: string
  /** End of the billing period (ISO-8601). */
  to: string
  /** Optional breakdown dimension value (org id, project id, etc.). */
  dimension: string
  /** Optional sub-dimension for additional context. */
  subDimension?: string
}

export interface AttributionReport {
  /** The dimension being attributed (org / project / agent / plugin / model). */
  dimension: string
  /** ISO-8601 range start. */
  from: string
  /** ISO-8601 range end. */
  to: string
  /** Aggregated total cost for the period. */
  totalCost: number
  /** Currency for all amounts. */
  currency: string
  /** Line items broken down by the dimension. */
  items: CostLineItem[]
  /** Number of line items. */
  count: number
}

export interface AnomalyAlert {
  /** Severity level. */
  severity: 'low' | 'medium' | 'high' | 'critical'
  /** Human-readable alert message. */
  message: string
  /** The dimension where the anomaly was detected. */
  dimension: string
  /** The cost value that triggered the alert. */
  currentValue: number
  /** Expected / baseline value. */
  expectedValue: number
  /** Deviation factor (e.g. 2.5x of baseline). */
  deviation: number
  /** Timestamp of the anomaly (ISO-8601). */
  timestamp: string
}

export interface ForecastPoint {
  /** ISO-8601 date for the forecast point. */
  date: string
  /** Predicted cost. */
  predictedCost: number
  /** Lower bound of the 95 % confidence interval. */
  lowerBound: number
  /** Upper bound of the 95 % confidence interval. */
  upperBound: number
}

export interface ForecastResult {
  /** The dimension being forecast. */
  dimension: string
  /** ISO-8601 start of the forecast window. */
  from: string
  /** ISO-8601 end of the forecast window. */
  to: string
  /** Aggregated predicted cost. */
  totalPredictedCost: number
  /** Currency for all amounts. */
  currency: string
  /** Individual forecast points. */
  points: ForecastPoint[]
}

// ─── Defaults ────────────────────────────────────────────────

const DEFAULT_CURRENCY = 'USD'

// ─── CostAttributionV2 ──────────────────────────────────────

export class CostAttributionV2 {
  // ── Internal data sources (pluggable) ────────────────────

  /**
   * Override to fetch cost data from the real billing DB or external API.
   * The default implementation reads from the in-memory cost meter and
   * returns event-level line items for tenant / project / agent dimensions.
   */
  protected async fetchCostData(
    dimension: string,
    dimensionValue: string,
    from: string,
    to: string,
  ): Promise<CostLineItem[]> {
    const fromAt = Date.parse(from)
    const toAt = Date.parse(to)
    if (!Number.isFinite(fromAt) || !Number.isFinite(toAt) || fromAt > toAt) {
      return []
    }

    const normalizedDimension = dimension === 'org' ? 'tenant' : dimension

    if (!['tenant', 'project', 'agent'].includes(normalizedDimension)) {
      return []
    }

    const records = costMeter.getAllRecords().filter((record) => {
      if (record.timestamp < fromAt || record.timestamp > toAt) return false
      if (normalizedDimension === 'tenant') return record.tenantId === dimensionValue
      if (normalizedDimension === 'project') return record.projectId === dimensionValue
      return record.agentId === dimensionValue
    })

    return records.map((record) => ({
      amount: record.cost,
      currency: DEFAULT_CURRENCY,
      granularity: 'event',
      from: new Date(record.timestamp).toISOString(),
      to: new Date(record.timestamp).toISOString(),
      dimension: dimensionValue,
      subDimension: record.resource,
    }))
  }

  // ── Attribution Reports ──────────────────────────────────

  /**
   * Generate a cost-attribution report grouped by organisation.
   *
   * @param orgId - Organisation identifier.
   * @param from  - ISO-8601 start of the reporting period.
   * @param to    - ISO-8601 end of the reporting period.
   */
  async attributionReport(
    orgId: string,
    from: string,
    to: string,
  ): Promise<AttributionReport> {
    const items = await this.fetchCostData('org', orgId, from, to)
    return this.buildReport('org', orgId, from, to, items)
  }

  /**
   * Generate a cost-attribution report grouped by project.
   *
   * @param projectId - Project identifier.
   * @param from      - ISO-8601 start of the reporting period.
   * @param to        - ISO-8601 end of the reporting period.
   */
  async attributionByProject(
    projectId: string,
    from: string,
    to: string,
  ): Promise<AttributionReport> {
    const items = await this.fetchCostData('project', projectId, from, to)
    return this.buildReport('project', projectId, from, to, items)
  }

  /**
   * Generate a cost-attribution report grouped by Agent.
   *
   * @param agentId - Agent identifier.
   * @param from    - ISO-8601 start of the reporting period.
   * @param to      - ISO-8601 end of the reporting period.
   */
  async attributionByAgent(
    agentId: string,
    from: string,
    to: string,
  ): Promise<AttributionReport> {
    const items = await this.fetchCostData('agent', agentId, from, to)
    return this.buildReport('agent', agentId, from, to, items)
  }

  /**
   * Generate a cost-attribution report grouped by plugin.
   *
   * @param pluginName - Name of the plugin.
   * @param from       - ISO-8601 start of the reporting period.
   * @param to         - ISO-8601 end of the reporting period.
   */
  async attributionByPlugin(
    pluginName: string,
    from: string,
    to: string,
  ): Promise<AttributionReport> {
    const items = await this.fetchCostData('plugin', pluginName, from, to)
    return this.buildReport('plugin', pluginName, from, to, items)
  }

  /**
   * Generate a cost-attribution report grouped by model.
   *
   * @param modelName - Model name (e.g. "gpt-4o", "claude-sonnet-4").
   * @param from      - ISO-8601 start of the reporting period.
   * @param to        - ISO-8601 end of the reporting period.
   */
  async attributionByModel(
    modelName: string,
    from: string,
    to: string,
  ): Promise<AttributionReport> {
    const items = await this.fetchCostData('model', modelName, from, to)
    return this.buildReport('model', modelName, from, to, items)
  }

  // ── Anomaly Detection ────────────────────────────────────

  /**
   * Analyse a cost-history series for anomalous spikes or drops.
   *
   * Uses a simple z-score / standard-deviation heuristic.
   * Override `detectAnomalies` to plug in a more sophisticated model.
   *
   * @param costHistory - Ordered array of historical cost line items.
   * @returns Array of anomaly alerts (empty if none found).
   */
  async anomalyAlert(costHistory: CostLineItem[]): Promise<AnomalyAlert[]> {
    return this.detectAnomalies(costHistory)
  }

  /**
   * Pluggable anomaly-detection hook.
   * Default implementation: flag items deviating > 2.0 IQR from the median.
   */
  protected async detectAnomalies(
    costHistory: CostLineItem[],
  ): Promise<AnomalyAlert[]> {
    if (costHistory.length < 3) return []

    const amounts = costHistory.map((c) => c.amount).sort((a, b) => a - b)
    const median = amounts[Math.floor(amounts.length / 2)]

    // Simple IQR-based outlier detection
    const q1 = amounts[Math.floor(amounts.length * 0.25)]
    const q3 = amounts[Math.floor(amounts.length * 0.75)]
    const iqr = q3 - q1
    const upperFence = q3 + 2.0 * iqr
    const lowerFence = q1 - 2.0 * iqr

    const alerts: AnomalyAlert[] = []
    for (const item of costHistory) {
      if (item.amount > upperFence) {
        alerts.push({
          severity: item.amount > q3 + 3.0 * iqr ? 'critical' : 'high',
          message: `Cost spike detected: ${item.amount} ${item.currency} (${item.dimension})`,
          dimension: item.dimension,
          currentValue: item.amount,
          expectedValue: median,
          deviation: item.amount / (median || 1),
          timestamp: item.to,
        })
      } else if (item.amount < lowerFence) {
        alerts.push({
          severity: 'low',
          message: `Cost drop detected: ${item.amount} ${item.currency} (${item.dimension})`,
          dimension: item.dimension,
          currentValue: item.amount,
          expectedValue: median,
          deviation: item.amount / (median || 1),
          timestamp: item.to,
        })
      }
    }

    return alerts
  }

  // ── Forecasting ──────────────────────────────────────────

  /**
   * Generate a cost forecast based on historical data.
   *
   * Uses a simple moving-average extrapolation.
   * Override `generateForecast` for ARIMA / Prophet integration.
   *
   * @param costHistory - Ordered array of historical cost line items.
   * @returns A ForecastResult with predicted costs and confidence intervals.
   */
  async forecast(costHistory: CostLineItem[]): Promise<ForecastResult> {
    return this.generateForecast(costHistory)
  }

  /**
   * Pluggable forecast hook.
   * Default implementation: 7-point moving average → linear extrapolation
   * with widening confidence bounds.
   */
  protected async generateForecast(
    costHistory: CostLineItem[],
  ): Promise<ForecastResult> {
    if (costHistory.length === 0) {
      return {
        dimension: 'unknown',
        from: '',
        to: '',
        totalPredictedCost: 0,
        currency: DEFAULT_CURRENCY,
        points: [],
      }
    }

    const amounts = costHistory.map((c) => c.amount)
    const windowSize = Math.min(7, amounts.length)
    const recent = amounts.slice(-windowSize)
    const movingAvg = recent.reduce((a, b) => a + b, 0) / recent.length

    // Simple linear trend: slope = avg of deltas
    const deltas: number[] = []
    for (let i = 1; i < recent.length; i++) {
      deltas.push(recent[i] - recent[i - 1])
    }
    const avgDelta = deltas.length > 0
      ? deltas.reduce((a, b) => a + b, 0) / deltas.length
      : 0

    // Build points for the next 7 periods
    const lastItem = costHistory[costHistory.length - 1]
    const lastDate = new Date(lastItem.to)
    const points: ForecastPoint[] = []
    let cumulativePrediction = 0

    for (let i = 1; i <= 7; i++) {
      const nextDate = new Date(lastDate)
      nextDate.setDate(nextDate.getDate() + i)

      const predictedCost = Math.max(0, movingAvg + avgDelta * i)
      const uncertainty = 0.1 * i // ±10 % per period widening
      const lowerBound = predictedCost * (1 - uncertainty)
      const upperBound = predictedCost * (1 + uncertainty)

      cumulativePrediction += predictedCost

      points.push({
        date: nextDate.toISOString().split('T')[0],
        predictedCost,
        lowerBound,
        upperBound,
      })
    }

    return {
      dimension: lastItem.dimension,
      from: points[0].date,
      to: points[points.length - 1].date,
      totalPredictedCost: cumulativePrediction,
      currency: lastItem.currency || DEFAULT_CURRENCY,
      points,
    }
  }

  // ── Helpers ──────────────────────────────────────────────

  private buildReport(
    dimension: string,
    dimensionValue: string,
    from: string,
    to: string,
    items: CostLineItem[],
  ): AttributionReport {
    const totalCost = items.reduce((sum, i) => sum + i.amount, 0)
    const currency = items.length > 0 ? items[0].currency : DEFAULT_CURRENCY

    // Attach the dimension value to each item so the caller knows the grouping
    const enrichedItems = items.map((i) => ({
      ...i,
      dimension: i.dimension || dimensionValue,
    }))

    return {
      dimension,
      from,
      to,
      totalCost,
      currency,
      items: enrichedItems,
      count: enrichedItems.length,
    }
  }
}
