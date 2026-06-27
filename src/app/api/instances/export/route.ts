import { NextRequest, NextResponse } from 'next/server'
import { ExportOptionsSchema, exportInstance } from '@/server/instance-export-service'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const options = ExportOptionsSchema.parse(body)
    const { buffer } = await exportInstance(options)

    const filename = `agenthub-instance-${
      new Date().toISOString().slice(0, 10)
    }.agenthub-instance.gz`

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'Invalid export options', details: 'errors' in err ? err.errors : undefined },
        { status: 400 },
      )
    }
    console.warn('[api/instances/export]', err)
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Export failed' },
      { status: 500 },
    )
  }
}
