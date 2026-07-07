// V3 POC: Auth.js Next.js App Router catch-all route
// Handles all /api/auth/* endpoints (signIn, callback, signOut, session, csrf, etc.)

import { handlers } from '@/server/auth/auth-config'

export const { GET, POST } = handlers
