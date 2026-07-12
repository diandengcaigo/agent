import type { Job } from 'bullmq'
import { z } from 'zod'

import { executeToolInvocation } from '@/server/tool-gateway'
import { toolRegistry } from '@/server/tools/registry'
import type { ToolContext } from '@/server/tools/types'
import { exportArtifactBundle, exportAudit, exportProject, getExportJob, updateExportJobStatus } from '@/server/export-service'
import { deliverWebhook, type WebhookDeliveryEvent } from '@/server/webhook-delivery-service'

export interface ToolExecJobData {
  toolName: string
  args?: unknown
  context?: Partial<ToolContext>
}

export interface ExportJobData {
  jobId?: string
  exportType: 'project' | 'audit' | 'artifact'
  projectId?: string
  artifactId?: string
  format?: 'json' | 'csv'
}

export interface WebhookDeliveryJobData {
  subscriptionId: string
  event: WebhookDeliveryEvent
}

const ToolContextSchema = z.object({
  conversationId: z.string().min(1),
  workspacePath: z.string().min(1),
  agentId: z.string().min(1),
  runId: z.string().min(1),
})

function hasExecutableContext(context?: Partial<ToolContext>): context is ToolContext {
  if (!context) return false
  const result = ToolContextSchema.safeParse(context)
  return result.success && context.abortSignal instanceof AbortSignal
}

function buildSyntheticToolContext(data: ToolExecJobData): ToolContext {
  const timestamp = Date.now()
  return {
    conversationId: data.context?.conversationId ?? `queue-tool-${timestamp}`,
    workspacePath: data.context?.workspacePath ?? process.cwd(),
    agentId: data.context?.agentId ?? 'queue-worker',
    runId: data.context?.runId ?? `queue-run-${timestamp}`,
    abortSignal: data.context?.abortSignal ?? new AbortController().signal,
  }
}

export async function processToolExecJob(job: Job<ToolExecJobData>): Promise<unknown> {
  const { toolName } = job.data
  const tool = toolRegistry.get(toolName)
  if (!tool) {
    throw new Error(`Unknown tool: ${toolName}`)
  }

  const args = job.data.args ?? {}
  const context = hasExecutableContext(job.data.context)
    ? job.data.context
    : buildSyntheticToolContext(job.data)

  if (hasExecutableContext(job.data.context)) {
    const result = await executeToolInvocation(toolName, args, context)
    if (!result.ok) {
      throw new Error(result.error)
    }
    return result.value
  }

  const result = await tool.handler(args, context)
  if (!result.ok) {
    throw new Error(result.error)
  }
  return result.value
}

export async function processExportJob(job: Job<ExportJobData>): Promise<unknown> {
  const { exportType, projectId, artifactId, format, jobId } = job.data
  const exportJob = jobId ? await getExportJob(jobId) : null

  if (jobId && exportJob) {
    await updateExportJobStatus(jobId, 'running')
  }

  try {
    let result: unknown

    switch (exportType) {
      case 'project': {
        if (!projectId) throw new Error('projectId is required for project exports')
        result = await exportProject(projectId)
        break
      }
      case 'audit': {
        if (!projectId) throw new Error('projectId is required for audit exports')
        result = await exportAudit(projectId, format ?? 'json')
        break
      }
      case 'artifact': {
        if (!artifactId) throw new Error('artifactId is required for artifact exports')
        result = await exportArtifactBundle(artifactId)
        break
      }
      default:
        throw new Error(`Unsupported export type: ${exportType}`)
    }

    if (jobId && exportJob) {
      const fileSize =
        typeof result === 'object' && result !== null && 'buffer' in result
          ? (result as { buffer?: Buffer }).buffer?.byteLength ?? null
          : typeof result === 'object' && result !== null && 'data' in result
            ? Buffer.byteLength(String((result as { data?: string }).data ?? ''), 'utf8')
            : null
      await updateExportJobStatus(jobId, 'completed', { fileSize: fileSize ?? undefined })
    }

    return result
  } catch (error) {
    if (jobId && exportJob) {
      await updateExportJobStatus(jobId, 'failed', {
        error: error instanceof Error ? error.message : String(error),
      })
    }
    throw error
  }
}

export async function processWebhookDeliveryJob(job: Job<WebhookDeliveryJobData>): Promise<unknown> {
  return deliverWebhook(job.data.subscriptionId, job.data.event)
}
