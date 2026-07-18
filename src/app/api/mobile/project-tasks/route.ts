import type { NextRequest } from 'next/server'

import { requireMobileAuth } from '@/server/mobile-auth'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { getMobileProjectTasks } from '@/server/mobile-service'

export const OPTIONS = mobileOptions

export async function GET(req: NextRequest) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  return mobileJson(req, await getMobileProjectTasks())
}
