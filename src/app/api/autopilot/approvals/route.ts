import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  AutopilotApprovalGateServiceError,
  createAutopilotApprovalRequest,
  getAutopilotApprovalGateSnapshot,
} from '@/server/autopilot-approval-gate-service'

export const runtime = 'nodejs'

const CreateApprovalBody = z.object({
  candidateId: z.string().min(1),
  requestedBy: z.string().min(1).default('autopilot'),
  reason: z.string().optional().nullable(),
})

export async function GET() {
  const approvalGate = await getAutopilotApprovalGateSnapshot()
  return NextResponse.json({ approvalGate })
}

export async function POST(req: Request) {
  const body = CreateApprovalBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid Autopilot approval request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await createAutopilotApprovalRequest(body.data)
    return NextResponse.json(result, { status: result.created ? 201 : 200 })
  } catch (err) {
    if (err instanceof AutopilotApprovalGateServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        {
          status:
            err.code === 'AUTOPILOT_APPROVAL_CANDIDATE_NOT_FOUND'
              ? 404
              : err.code === 'AUTOPILOT_APPROVAL_CANDIDATE_BLOCKED'
                ? 409
                : err.code === 'AUTOPILOT_APPROVAL_PROJECT_REQUIRED'
                  ? 400
                  : 400,
        },
      )
    }

    return NextResponse.json({ error: 'Failed to create Autopilot approval request' }, { status: 500 })
  }
}
