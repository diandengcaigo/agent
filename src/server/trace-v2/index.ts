/**
 * POC-3 Trace v2 — 模块入口
 *
 * 导出 TraceCollector 单例，并在模块加载时自动订阅 EventBus。
 */

import { eventBus } from '@/server/event-bus'

import { TraceCollector } from './trace-collector'

/** TraceCollector 单例 */
export const traceCollector = new TraceCollector()

// 模块加载时自动启动并订阅 EventBus
traceCollector.start()
traceCollector.subscribeToEventBus(eventBus)

export { TraceCollector } from './trace-collector'
export type { SpanType, SpanStatus, TraceStatus } from './trace-collector'
