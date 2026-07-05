import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const target = new URL(req.url)
  target.pathname = target.pathname.replace('/api/paac/approvals', '/api/project-approvals')
  const res = await fetch(target.toString(), {
    headers: { 'content-type': 'application/json' },
  })
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}

export async function POST(req: NextRequest) {
  const target = new URL(req.url)
  target.pathname = target.pathname.replace('/api/paac/approvals', '/api/project-approvals')
  const body = await req.json().catch(() => null)
  const res = await fetch(target.toString(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  return NextResponse.json(data, { status: res.status })
}
