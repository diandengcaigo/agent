/**
 * Profile service — L3 Application Service for Multi-Profile management.
 *
 * Enables users to switch between named profiles with distinct agent/model/theme configs.
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProfileRow, ProfileInsert } from '@/db/schema'

export class ProfileServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'PROFILE_NOT_FOUND',
  ) {
    super(message)
    this.name = 'ProfileServiceError'
  }
}

export async function listProfiles(): Promise<ProfileRow[]> {
  return db.query.profiles.findMany({ orderBy: (p, { desc }) => [desc(p.createdAt)] })
}

export async function getProfile(id: string): Promise<ProfileRow | undefined> {
  return db.query.profiles.findFirst({ where: eq(schema.profiles.id, id) })
}

export async function createProfile(input: Omit<ProfileInsert, 'id' | 'createdAt'>): Promise<ProfileRow> {
  const id = `pf_${Math.random().toString(36).slice(2, 10)}`
  const now = Date.now()

  // Deactivate all others if this one is active
  if (input.isActive) {
    await db
      .update(schema.profiles)
      .set({ isActive: false })
      .where(eq(schema.profiles.isActive, true))
      .catch(() => undefined)
  }

  await db.insert(schema.profiles).values({
    id,
    name: input.name,
    description: input.description ?? '',
    config: input.config ?? {},
    isActive: input.isActive ?? false,
    createdAt: now,
  })

  return (await db.query.profiles.findFirst({ where: eq(schema.profiles.id, id) }))!
}

export async function activateProfile(id: string): Promise<ProfileRow> {
  const target = await db.query.profiles.findFirst({ where: eq(schema.profiles.id, id) })
  if (!target) throw new ProfileServiceError(`Profile not found: ${id}`, 'PROFILE_NOT_FOUND')

  await db.update(schema.profiles).set({ isActive: false }).where(eq(schema.profiles.isActive, true)).catch(() => undefined)
  await db.update(schema.profiles).set({ isActive: true }).where(eq(schema.profiles.id, id))
  return (await db.query.profiles.findFirst({ where: eq(schema.profiles.id, id) })) ?? target
}
