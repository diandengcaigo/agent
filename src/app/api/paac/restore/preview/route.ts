import { NextRequest, NextResponse } from 'next/server'

import { unpackArchive, previewImport } from '@/server/instance-import-service'
import { getPendingInstanceImports, pruneExpiredInstanceImports } from '@/server/instance-import-session'
import { randomUUID } from 'crypto'
import { AppError } from '@/server/app-error'

const MAX_UPLOAD_SIZE = 100 * 1024 * 1024
const TOKEN_TTL = 30 * 60 * 1000

setInterval(() => {
  pruneExpiredInstanceImports()
}, 5 * 60 * 1000)

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file')
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded. Use field name "file"' }, { status: 400 })
    }
    if (file.size > MAX_UPLOAD_SIZE) {
      return NextResponse.json({ error: `File too large. Max ${MAX_UPLOAD_SIZE / 1024 / 1024}MB` }, { status: 413 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    const pkg = unpackArchive(buffer)
    const preview = await previewImport(pkg)

    const token = randomUUID()
    getPendingInstanceImports().set(token, { pkg, expiresAt: Date.now() + TOKEN_TTL })

    return NextResponse.json({ token, preview })
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    const message = error instanceof Error ? error.message : 'PAAC restore preview failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
