/**
 * Profile service — L3 Application Service for Multi-Profile management.
 *
 * Enables users to switch between named profiles with distinct agent/model/theme configs.
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { ProfileRow, ProfileInsert } from '@/db/schema'
import {
  buildControlPlaneAuditMetadata,
  summarizeChangedFields,
  summarizeObjectKeys,
} from '@/server/control-plane-audit'
import { recordAuditEventOn } from '@/server/audit-service'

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
  return db.transaction((tx) => {
    // Deactivate all others if this one is active.
    if (input.isActive) {
      tx
        .update(schema.profiles)
        .set({ isActive: false })
        .where(eq(schema.profiles.isActive, true))
        .run()
    }

    tx.insert(schema.profiles).values({
      id,
      name: input.name,
      description: input.description ?? '',
      config: input.config ?? {},
      isActive: input.isActive ?? false,
      createdAt: now,
    }).run()

    const inserted = tx.select().from(schema.profiles).where(eq(schema.profiles.id, id)).get()
    if (!inserted) {
      throw new Error(`Profile insert succeeded but row missing: ${id}`)
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: inserted.id,
      action: 'created',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'profile',
        resourceId: inserted.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          name: inserted.name,
          descriptionLength: inserted.description.length,
          isActive: inserted.isActive,
          configKeys: summarizeObjectKeys(inserted.config as Record<string, unknown>).keys,
        },
      }),
    })

    return inserted
  })
}

export async function activateProfile(id: string): Promise<ProfileRow> {
  return db.transaction((tx) => {
    const target = tx.select().from(schema.profiles).where(eq(schema.profiles.id, id)).get()
    if (!target) throw new ProfileServiceError(`Profile not found: ${id}`, 'PROFILE_NOT_FOUND')

    tx.update(schema.profiles).set({ isActive: false }).where(eq(schema.profiles.isActive, true)).run()
    tx.update(schema.profiles).set({ isActive: true }).where(eq(schema.profiles.id, id)).run()

    const updated = tx.select().from(schema.profiles).where(eq(schema.profiles.id, id)).get() ?? target

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'profile',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: summarizeChangedFields(
          { isActive: target.isActive },
          { isActive: updated.isActive },
          ['isActive'],
        ),
      }),
    })

    return updated
  })
}
