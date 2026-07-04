import { NextRequest, NextResponse } from 'next/server'

import { statusForErrorMessage } from '@/server/api-error'
import { ExportOptionsSchema, exportInstance } from '@/server/instance-export-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const options = ExportOptionsSchema.parse(body)
    const { buffer } = await exportInstance(options)

    const filename = `paac-backup-${new Date().toISOString().slice(0, 10)}.agenthub-instance.gz`
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'PAAC backup failed'
    return NextResponse.json({ error: message }, { status: statusForErrorMessage(message) })
  }
}
