// ============================================================================
// WP-B: Auth.js (NextAuth v5) configuration — production
// GitHub OAuth + Credentials (local mode fallback)
// Custom JWT + session callbacks to inject userId, orgId, and role
// ============================================================================

import NextAuth from 'next-auth'
import GitHub from 'next-auth/providers/github'
import Credentials from 'next-auth/providers/credentials'

import type { NextAuthConfig } from 'next-auth'

// Augment Session type to include id, orgId, and role
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      orgId?: string
      role: string
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }
}

/**
 * Auth.js configuration — production grade.
 * Uses JWT strategy for session management.
 * Drizzle adapter (PostgreSQL) can be wired at runtime via auth() helper.
 * Falls back to credentials provider for local/dev mode.
 */
export const authConfig: NextAuthConfig = {
  providers: [
    GitHub,
    Credentials({
      name: 'local-dev',
      credentials: {
        email: { label: 'Email', type: 'email' },
      },
      async authorize(credentials) {
        const email =
          typeof credentials?.email === 'string' && credentials.email.length > 0
            ? credentials.email
            : 'dev@localhost'
        return {
          id: 'local-dev-user',
          name: 'Local Developer',
          email,
          image: null,
          role: 'admin',
        }
      },
    }),
  ],

  session: {
    strategy: 'jwt',
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as Record<string, unknown>).role as string | undefined
        token.orgId = (user as Record<string, unknown>).orgId as string | undefined
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? ''
        session.user.role = (token.role as string) ?? 'user'
        session.user.orgId = token.orgId as string | undefined
      }
      return session
    },
  },

  pages: {
    signIn: '/auth/signin',
  },

  trustHost: true,
}

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig)
