import { NextRequest, NextResponse } from 'next/server'
import { unpackArchive, previewImport } from '@/server/instance-import-service'
import { randomUUID } from 'crypto'

// In-memory store for imported packages between preview and confirm
const pendingPackages = new Map<string, { pkg: any; expiresAt: number }>()

const MAX_UPLOAD_SIZE = 100 * 1024 * 1024 // 100MB
const TOKEN_TTL = 30 * 60 * 1000 // 30 minutes

// Clean expired packages
setInterval(() => {
  const now = Date.now()
  for (const [token, entry] of pendingPackages) {
    if (entry.expiresAt < now) pendingPackages.delete(token)
  }
}, 5 * 60 * 1000)

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get('content-type') ?? ''
    if (!contentType.includes('multipart/form-data')) {
      return NextResponse.json({ error: 'Expected multipart/form-data' }, { status: 400 })
    }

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
    pendingPackages.set(token, { pkg, expiresAt: Date.now() + TOKEN_TTL })

    return NextResponse.json({ token, preview })
  } catch (err: any) {
    console.warn('[api/instances/import/preview]', err.message)
    return NextResponse.json({ error: err.message || 'Import preview failed' }, { status: 400 })
  }
}
