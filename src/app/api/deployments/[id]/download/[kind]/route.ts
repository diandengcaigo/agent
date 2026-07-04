import { NextResponse } from 'next/server'

import {
  buildDeploymentContainerZip,
  buildDeploymentSourceZip,
} from '@/server/deployment-service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ id: string; kind: string }>
}

export async function GET(_req: Request, ctx: RouteContext) {
  const { id, kind } = await ctx.params
  if (kind !== 'source' && kind !== 'container') {
    return NextResponse.json({ error: 'Invalid download kind' }, { status: 400 })
  }

  const download =
    kind === 'source'
      ? await buildDeploymentSourceZip(id)
      : await buildDeploymentContainerZip(id)

  if (!download) {
    return NextResponse.json({ error: 'Deployment not found' }, { status: 404 })
  }

  return new NextResponse(download.body, {
    headers: {
      'Content-Type': download.contentType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(download.fileName)}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  })
}
