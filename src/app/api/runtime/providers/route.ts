import { NextResponse } from 'next/server'

import { listRuntimeProviderCatalog } from '@/server/runtime-provider-catalog'

export async function GET(): Promise<Response> {
  return NextResponse.json({ providers: listRuntimeProviderCatalog() })
}

