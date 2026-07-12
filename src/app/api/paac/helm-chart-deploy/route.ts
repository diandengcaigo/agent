import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const target = new URL(req.url)
  target.pathname = target.pathname.replace('/api/paac', '/api')
  const res = await fetch(target.toString(), {
    headers: { 'content-type': 'application/json' },
  })
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}
