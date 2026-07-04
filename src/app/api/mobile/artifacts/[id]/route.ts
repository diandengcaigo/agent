import type { NextRequest } from 'next/server'

import { MobileServiceError } from '@/server/mobile-service'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'
import { getMobileArtifact } from '@/server/mobile-service'

interface RouteContext {
  params: Promise<{ id: string }>
}

export const OPTIONS = mobileOptions

export async function GET(req: NextRequest, ctx: RouteContext) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const { id } = await ctx.params
  try {
    return mobileJson(req, { artifact: await getMobileArtifact(id) })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status = err instanceof MobileServiceError && err.code === 'MOBILE_ARTIFACT_NOT_FOUND' ? 404 : 500
    return mobileJson(req, { error: message }, { status })
  }
}
