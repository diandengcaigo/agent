import { NextRequest, NextResponse } from 'next/server'
import { executeImport } from '@/server/instance-import-service'
import type { ConflictResolution } from '@/server/instance-export-service'

// Shared pending packages store (same memory space in Next.js server)
// Access through module-level Map exported from preview route
declare global {
  var __instanceImportPending: Map<string, { pkg: any; expiresAt: number }> | undefined
}

function getPendingPackages(): Map<string, { pkg: any; expiresAt: number }> {
  if (!globalThis.__instanceImportPending) {
    globalThis.__instanceImportPending = new Map()
  }
  return globalThis.__instanceImportPending
}

const ConfirmBodySchema = {
  token: '',
  resolutions: [] as ConflictResolution[],
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { token, resolutions } = body as typeof ConfirmBodySchema

    if (!token || typeof token !== 'string') {
      return NextResponse.json({ error: 'Missing import token' }, { status: 400 })
    }

    const pending = getPendingPackages().get(token)
    if (!pending) {
      return NextResponse.json({ error: 'Import token expired or not found. Re-upload for a new preview.' }, { status: 404 })
    }

    if (pending.expiresAt < Date.now()) {
      getPendingPackages().delete(token)
      return NextResponse.json({ error: 'Import token expired' }, { status: 410 })
    }

    const result = await executeImport(pending.pkg, resolutions ?? [])
    getPendingPackages().delete(token)

    return NextResponse.json(result)
  } catch (err: any) {
    console.warn('[api/instances/import/confirm]', err.message)
    return NextResponse.json({ error: err.message || 'Import failed' }, { status: 500 })
  }
}
