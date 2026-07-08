import {
  ConsoleSpanExporter,
  BatchSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'
import type { Resource } from '@opentelemetry/resources'

/** Configuration for the OTLP exporter */
export interface OtlpExporterConfig {
  url?: string
  headers?: Record<string, string>
  concurrencyLimit?: number
}

/** Configuration for trace export */
export interface TraceExportConfig {
  /** Enable console exporter for debugging */
  consoleExporter?: boolean
  /** Enable OTLP exporter */
  otlpExporter?: boolean | OtlpExporterConfig
  /** Service name for the resource */
  serviceName?: string
}

/** Default service name */
const DEFAULT_SERVICE_NAME = 'agenthub'

/** SDK version string used in resource attributes */
const SDK_VERSION = '2.9.0'

/**
 * Create a ConsoleSpanExporter wrapped with a BatchSpanProcessor.
 * Useful for local debugging.
 */
export function createConsoleExporter(): BatchSpanProcessor {
  const exporter = new ConsoleSpanExporter()
  return new BatchSpanProcessor(exporter)
}

/**
 * Create an OTLP exporter with the given configuration.
 * Defaults to sending to the standard OTLP HTTP endpoint.
 */
export function createOtlpExporter(
  config?: OtlpExporterConfig,
): BatchSpanProcessor {
  const exporter = new OTLPTraceExporter({
    url: config?.url ?? 'http://localhost:4318/v1/traces',
    headers: config?.headers,
    concurrencyLimit: config?.concurrencyLimit ?? 30,
  })
  return new BatchSpanProcessor(exporter)
}

/**
 * Build a Resource describing the service for export.
 */
export function buildTraceResource(serviceName?: string): Resource {
  return resourceFromAttributes({
    'service.name': serviceName ?? DEFAULT_SERVICE_NAME,
    'telemetry.sdk.name': 'opentelemetry',
    'telemetry.sdk.language': 'nodejs',
    'telemetry.sdk.version': SDK_VERSION,
  })
}

/**
 * Convenience: create the full set of span processors based on config.
 * Returns an array of BatchSpanProcessor instances ready to be registered.
 */
export function createTraceProcessors(
  config?: TraceExportConfig,
): BatchSpanProcessor[] {
  const processors: BatchSpanProcessor[] = []

  if (config?.consoleExporter ?? true) {
    processors.push(createConsoleExporter())
  }

  if (config?.otlpExporter) {
    const otlpCfg: OtlpExporterConfig =
      typeof config.otlpExporter === 'object' ? config.otlpExporter : {}
    processors.push(createOtlpExporter(otlpCfg))
  }

  return processors
}

/**
 * Create a Resource that identifies this service in traces.
 */
export function createTraceResource(config?: TraceExportConfig): Resource {
  return buildTraceResource(config?.serviceName)
}
