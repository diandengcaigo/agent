import { NextRequest, NextResponse } from 'next/server'
import { executeImport } from '@/server/instance-import-service'
import { getPendingInstanceImports } from '@/server/instance-import-session'
import type { ConflictResolution } from '@/server/instance-export-service'

interface ConfirmBody {
  token?: unknown
  resolutions?: ConflictResolution[]
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, resolutions } = body as ConfirmBody

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Missing import token' }, { status: 400 })
    }

    const pendingImports = getPendingInstanceImports()
    const pending = pendingImports.get(token)
    if (!pending) {
      return NextResponse.json({ error: 'Import token expired or not found. Re-upload for a new preview.' }, { status: 404 })
    }

    if (pending.expiresAt < Date.now()) {
      pendingImports.delete(token)
      return NextResponse.json({ error: 'Import token expired' }, { status: 410 })
    }

    const result = await executeImport(pending.pkg, resolutions ?? [])
    pendingImports.delete(token)

    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Import failed'
    console.warn('[api/instances/import/confirm]', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
