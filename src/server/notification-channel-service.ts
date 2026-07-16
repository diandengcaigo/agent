/**
 * Notification channel service — control-plane persistence and audit.
 */
import { eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { NotificationChannelRow, NotificationChannelInsert } from '@/db/schema'
import { recordAuditEventOn } from '@/server/audit-service'
import {
  buildControlPlaneAuditMetadata,
  summarizeChangedFields,
  summarizeObjectKeys,
} from '@/server/control-plane-audit'

export class NotificationChannelServiceError extends Error {
  constructor(
    message: string,
    public readonly code: 'NOTIFICATION_CHANNEL_NOT_FOUND',
  ) {
    super(message)
    this.name = 'NotificationChannelServiceError'
  }
}

export interface CreateNotificationChannelInput {
  name: string
  type: 'webhook' | 'feishu' | 'email' | 'telegram'
  config: Record<string, unknown>
  enabled?: boolean
}

export interface UpdateNotificationChannelInput {
  name?: string
  config?: Record<string, unknown>
  enabled?: boolean
}

const SENSITIVE_CONFIG_KEYS = [
  'secret',
  'token',
  'webhookSecret',
  'webhook_secret',
  'apiKey',
  'api_key',
  'password',
]

function newNotificationChannelId() {
  return `nc_${Math.random().toString(36).slice(2, 10)}`
}

function summarizeChannelConfig(config: Record<string, unknown>) {
  const keys = Object.keys(config).sort()
  const sensitiveKeys = keys.filter((key) =>
    SENSITIVE_CONFIG_KEYS.some((sensitive) => key.toLowerCase().includes(sensitive.toLowerCase())),
  )

  return {
    keys,
    sensitiveKeys,
  }
}

export async function createNotificationChannel(
  input: CreateNotificationChannelInput,
): Promise<NotificationChannelRow> {
  const now = Date.now()
  const id = newNotificationChannelId()

  return db.transaction((tx) => {
    const row: NotificationChannelInsert = {
      id,
      name: input.name,
      type: input.type,
      config: input.config,
      enabled: input.enabled ?? true,
      createdAt: now,
    }

    tx.insert(schema.notificationChannels).values(row).run()

    const inserted = tx.select().from(schema.notificationChannels).where(eq(schema.notificationChannels.id, id)).get()
    if (!inserted) {
      throw new NotificationChannelServiceError(
        'Notification channel insert succeeded but row missing',
        'NOTIFICATION_CHANNEL_NOT_FOUND',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: inserted.id,
      action: 'created',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'notification-channel',
        resourceId: inserted.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          name: inserted.name,
          type: inserted.type,
          enabled: inserted.enabled,
          ...summarizeChannelConfig(inserted.config),
        },
      }),
    })

    return inserted
  })
}

export async function updateNotificationChannel(
  id: string,
  input: UpdateNotificationChannelInput,
): Promise<NotificationChannelRow> {
  return db.transaction((tx) => {
    const current = tx.select().from(schema.notificationChannels).where(eq(schema.notificationChannels.id, id)).get()
    if (!current) {
      throw new NotificationChannelServiceError(
        `Notification channel not found: ${id}`,
        'NOTIFICATION_CHANNEL_NOT_FOUND',
      )
    }

    const updates: Record<string, unknown> = {}
    if (input.name !== undefined) updates.name = input.name
    if (input.config !== undefined) updates.config = input.config
    if (input.enabled !== undefined) updates.enabled = input.enabled

    if (Object.keys(updates).length === 0) {
      return current
    }

    tx.update(schema.notificationChannels).set(updates).where(eq(schema.notificationChannels.id, id)).run()

    const updated = tx.select().from(schema.notificationChannels).where(eq(schema.notificationChannels.id, id)).get()
    if (!updated) {
      throw new NotificationChannelServiceError(
        'Notification channel update succeeded but row missing',
        'NOTIFICATION_CHANNEL_NOT_FOUND',
      )
    }

    recordAuditEventOn(tx, {
      entityType: 'control_plane',
      entityId: updated.id,
      action: 'updated',
      actorId: null,
      metadata: buildControlPlaneAuditMetadata({
        resourceType: 'notification-channel',
        resourceId: updated.id,
        actorType: 'user',
        result: 'success',
        changeSummary: {
          ...summarizeChangedFields(
            {
              name: current.name,
              enabled: current.enabled,
            },
            {
              name: updated.name,
              enabled: updated.enabled,
            },
            ['name', 'enabled'],
          ),
          configKeys: summarizeObjectKeys(updated.config as Record<string, unknown>).keys,
          configSensitiveKeys: summarizeChannelConfig(updated.config).sensitiveKeys,
        },
      }),
    })

    return updated
  })
}
