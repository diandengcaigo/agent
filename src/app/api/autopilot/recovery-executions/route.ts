import { NextResponse } from 'next/server'
import { z } from 'zod'

import {
  executeAutopilotRecoveryApproval,
  getAutopilotRecoveryExecutionSnapshot,
  mapAutopilotRecoveryExecutionError,
} from '@/server/autopilot-recovery-execution-service'

export const runtime = 'nodejs'

const ExecuteRecoveryBody = z.object({
  approvalId: z.string().min(1),
  expectedVersion: z.number().int().positive(),
  executedBy: z.string().min(1).default('autopilot'),
  reason: z.string().optional().nullable(),
})

export async function GET() {
  const recoveryExecution = await getAutopilotRecoveryExecutionSnapshot()
  return NextResponse.json({ recoveryExecution })
}

export async function POST(req: Request) {
  const body = ExecuteRecoveryBody.safeParse(await req.json().catch(() => null))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid Autopilot recovery execution request', issues: body.error.issues }, { status: 400 })
  }

  try {
    const result = await executeAutopilotRecoveryApproval(body.data)
    return NextResponse.json(result)
  } catch (err) {
    const mapped = mapAutopilotRecoveryExecutionError(err)
    if (mapped.code) {
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: statusForCode(mapped.code) },
      )
    }

    return NextResponse.json({ error: 'Failed to execute Autopilot recovery approval' }, { status: 500 })
  }
}

function statusForCode(code: string): number {
  if (code === 'AUTOPILOT_RECOVERY_APPROVAL_NOT_FOUND' || code === 'PROJECT_RECOVERY_NOT_FOUND') return 404
  if (code === 'AUTOPILOT_RECOVERY_VERSION_CONFLICT' || code === 'PROJECT_RECOVERY_VERSION_CONFLICT') return 409
  if (code === 'AUTOPILOT_RECOVERY_APPROVAL_NOT_EXECUTABLE') return 409
  return 400
}
