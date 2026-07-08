import { trace, SpanStatusCode, context } from '@opentelemetry/api'
import type { Attributes, Tracer, Span } from '@opentelemetry/api'

/** Span types for agent operations */
export type SpanType =
  | 'agent_run'
  | 'tool_call'
  | 'plugin_call'
  | 'approval'
  | 'task_step'
  | 'workflow_step'

/** Status of a completed span */
export type SpanStatus = 'ok' | 'error' | 'cancelled'

/** A single span record used for building the trace tree */
export interface SpanRecord {
  spanId: string
  traceId: string
  parentSpanId: string | null
  name: string
  type: SpanType
  status: SpanStatus | null
  startTime: number // epoch ms
  endTime: number | null
  events: SpanEvent[]
  attributes: Attributes
  children: SpanRecord[]
}

/** An event attached to a span */
export interface SpanEvent {
  name: string
  timestamp: number
  attributes?: Attributes
}

/** Internal span state stored while the span is active */
interface ActiveSpan {
  span: Span
  record: SpanRecord
}

/**
 * TraceService manages the creation, lifecycle, and retrieval of spans.
 *
 * Spans are tracked both via OpenTelemetry for export and in an internal
 * tree for querying the full trace of a given span.
 */
export class TraceService {
  private tracer: Tracer
  private spans = new Map<string, ActiveSpan>()
  private rootSpanId: string | null = null

  constructor(tracerName = 'agenthub-trace') {
    this.tracer = trace.getTracer(tracerName)
  }

  /**
   * Start a new span with the given name and type.
   * Optionally provide a parent spanId to nest the span.
   * Returns the created spanId.
   */
  startSpan(
    name: string,
    type: SpanType,
    parentSpanId?: string,
    extraAttrs?: Attributes,
  ): string {
    const parentActive = parentSpanId
      ? this.spans.get(parentSpanId)
      : undefined

    const attrs: Attributes = {
      'span.type': type,
      ...extraAttrs,
    }

    let otelSpan: Span
    if (parentActive) {
      const ctx = trace.setSpan(context.active(), parentActive.span)
      otelSpan = this.tracer.startSpan(name, { attributes: attrs }, ctx)
    } else {
      otelSpan = this.tracer.startSpan(name, { attributes: attrs })
    }

    const record: SpanRecord = {
      spanId: otelSpan.spanContext().spanId,
      traceId: otelSpan.spanContext().traceId,
      parentSpanId: parentSpanId ?? null,
      name,
      type,
      status: null,
      startTime: Date.now(),
      endTime: null,
      events: [],
      attributes: attrs,
      children: [],
    }

    this.spans.set(record.spanId, { span: otelSpan, record })

    // Link to parent's children list
    if (parentActive) {
      parentActive.record.children.push(record)
    } else {
      this.rootSpanId = record.spanId
    }

    return record.spanId
  }

  /**
   * End a span and set its final status.
   */
  endSpan(spanId: string, status: SpanStatus): void {
    const active = this.spans.get(spanId)
    if (!active) {
      console.warn(`[TraceService] No span found for id: ${spanId}`)
      return
    }

    const otelStatus =
      status === 'ok'
        ? { code: SpanStatusCode.OK }
        : status === 'error'
          ? { code: SpanStatusCode.ERROR }
          : { code: SpanStatusCode.UNSET }

    active.span.setStatus(otelStatus)
    active.span.end()

    active.record.status = status
    active.record.endTime = Date.now()
  }

  /**
   * Add an event to an existing span.
   */
  addEvent(spanId: string, eventName: string, attrs?: Attributes): void {
    const active = this.spans.get(spanId)
    if (!active) {
      console.warn(`[TraceService] No span found for id: ${spanId}`)
      return
    }

    active.span.addEvent(eventName, attrs)
    active.record.events.push({
      name: eventName,
      timestamp: Date.now(),
      attributes: attrs,
    })
  }

  /**
   * Get the full trace tree starting from the given spanId.
   * Throws if the span does not exist.
   */
  getTrace(spanId: string): SpanRecord {
    const active = this.spans.get(spanId)
    if (!active) {
      throw new Error(`[TraceService] Span not found: ${spanId}`)
    }

    // Walk up to root then return the full tree
    const rootId = this.findRoot(spanId)
    const rootRecord = this.spans.get(rootId)!.record
    return this.buildTree(rootRecord)
  }

  /** Walk up parent pointers to find the root span */
  private findRoot(spanId: string): string {
    const active = this.spans.get(spanId)
    if (!active) return spanId

    if (active.record.parentSpanId && this.spans.has(active.record.parentSpanId)) {
      return this.findRoot(active.record.parentSpanId)
    }
    return spanId
  }

  /** Deep-clone a SpanRecord tree by traversing children */
  private buildTree(record: SpanRecord): SpanRecord {
    return {
      ...record,
      attributes: { ...record.attributes },
      events: record.events.map((e) => ({ ...e, attributes: { ...e.attributes } })),
      children: record.children.map((child) => this.buildTree(child)),
    }
  }

  /**
   * Dispose all active spans (force-end any unfinished spans).
   */
  dispose(): void {
    for (const [, active] of this.spans) {
      if (active.record.endTime === null) {
        active.span.setStatus({ code: SpanStatusCode.UNSET })
        active.span.end()
        active.record.status = 'cancelled'
        active.record.endTime = Date.now()
      }
    }
    this.spans.clear()
    this.rootSpanId = null
  }
}
