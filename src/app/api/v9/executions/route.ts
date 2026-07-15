import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getFederatedExecutionSnapshot } from '@/server/v9/federated-execution'
import {
  createFederatedExecutionInvocation,
  FederatedExecutionInvocationError,
} from '@/server/v9/federated-execution/federated-execution-command-service'

import {
  parseFederatedExecutionQueryFromRequest,
  parseFederatedExecutionScopeFromRequest,
  requireFederatedExecutionEnabled,
} from './_shared'

const CreateInvocationBody = z.object({
  projectId: z.string().min(1),
  taskId: z.string().min(1),
  approvalId: z.string().min(1),
  callerOrganizationId: z.string().min(1),
  providerOrganizationId: z.string().min(1),
  approvedCapabilityId: z.string().min(1),
  approvedCapabilityVersion: z.string().min(1),
  policyDecision: z.string().min(1),
  inputClassification: z.string().min(1),
  credentialBoundary: z.string().min(1),
  evidenceRequirements: z.array(z.string().min(1)).default([]),
  executionTimeWindow: z
    .object({
      startsAt: z.number().int(),
      endsAt: z.number().int(),
    })
    .optional(),
  requestSummary: z.string().optional(),
  resolvedBy: z.string().min(1),
  actorId: z.string().min(1),
  agentScriptHint: z.string().optional().nullable(),
})

export async function GET(request: Request) {
  const query = parseFederatedExecutionQueryFromRequest(request)
  const disabled = requireFederatedExecutionEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedExecution: query.v9FederatedExecution ?? null,
  })
  if (disabled) return disabled

  const scope = parseFederatedExecutionScopeFromRequest(request)
  const snapshot = await getFederatedExecutionSnapshot(scope, query)
  return NextResponse.json(snapshot)
}

export async function POST(request: Request) {
  const query = parseFederatedExecutionQueryFromRequest(request)
  const disabled = requireFederatedExecutionEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedExecution: query.v9FederatedExecution ?? null,
  })
  if (disabled) return disabled

  const body = CreateInvocationBody.safeParse(await request.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid federated execution invocation body', issues: body.error.issues }, { status: 400 })
  }

  try {
    const execution = await createFederatedExecutionInvocation(body.data)
    return NextResponse.json({ execution }, { status: 201 })
  } catch (error) {
    if (error instanceof FederatedExecutionInvocationError) {
      const status =
        error.code === 'APPROVAL_NOT_FOUND' ||
        error.code === 'PROJECT_NOT_FOUND' ||
        error.code === 'TASK_NOT_FOUND' ||
        error.code === 'APPROVAL_TASK_MISMATCH'
          ? 404
          : error.code === 'WINDOW_EXPIRED'
            ? 409
            : error.code === 'EXECUTION_NOT_FOUND'
              ? 404
              : 409
      return NextResponse.json({ error: error.code }, { status })
    }
    throw error
  }
}
