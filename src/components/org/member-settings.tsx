'use client'

import { useCallback, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

// ─── Types ──────────────────────────────────────────────────

export type MemberRole = 'owner' | 'admin' | 'viewer'

export interface Member {
  id: string
  name: string
  email: string
  role: MemberRole
  avatar?: string
}

interface MemberSettingsProps {
  members: Member[]
  currentUserId: string
  currentUserRole: MemberRole
  onInvite?: (email: string) => void
  onRemove?: (memberId: string) => void
  onChangeRole?: (memberId: string, newRole: MemberRole) => void
  className?: string
}

// ─── Helpers ────────────────────────────────────────────────

const ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  viewer: 'Viewer',
}

const ROLE_DESCRIPTIONS: Record<MemberRole, string> = {
  owner: 'Full access — can manage members, settings, and billing',
  admin: 'Can manage members and settings',
  viewer: 'Read-only access to projects and audits',
}

function canManage(role: MemberRole): boolean {
  return role === 'owner' || role === 'admin'
}

function getRoleOptions(currentUserRole: MemberRole): MemberRole[] {
  if (currentUserRole === 'owner') return ['owner', 'admin', 'viewer']
  if (currentUserRole === 'admin') return ['admin', 'viewer']
  return []
}

// ─── Component ──────────────────────────────────────────────

export function MemberSettings({
  members,
  currentUserId,
  currentUserRole,
  onInvite,
  onRemove,
  onChangeRole,
  className,
}: MemberSettingsProps) {
  const [inviteEmail, setInviteEmail] = useState('')
  const canManageMembers = canManage(currentUserRole)

  const handleInvite = useCallback(() => {
    const email = inviteEmail.trim()
    if (!email) return
    onInvite?.(email)
    setInviteEmail('')
  }, [inviteEmail, onInvite])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') handleInvite()
    },
    [handleInvite],
  )

  return (
    <Card className={cn('border-border/70 bg-card/95 shadow-sm', className)}>
      <CardHeader className="gap-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <svg
            className="size-5 text-primary"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          Member Settings
        </CardTitle>
        <CardDescription>Manage who has access to this organization.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Invite */}
        {canManageMembers && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/20 p-3">
            <Input
              placeholder="Enter email address to invite..."
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1"
              type="email"
            />
            <Button onClick={handleInvite} disabled={!inviteEmail.trim()} size="sm">
              Invite
            </Button>
          </div>
        )}

        {/* Member list */}
        <div className="space-y-2">
          {members.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              No members yet
            </div>
          ) : (
            members.map((member) => {
              const isSelf = member.id === currentUserId
              const isProtected = member.role === 'owner'
              const roleOptions = getRoleOptions(currentUserRole)
              // Owners cannot be removed or have their role changed by admins
              const canActOnMember = canManageMembers && !isProtected && !(isSelf && currentUserRole === 'owner')

              return (
                <div
                  key={member.id}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background px-4 py-3',
                    isSelf && 'ring-1 ring-primary/20',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                      {member.avatar ?? member.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium">{member.name}</span>
                        {isSelf && (
                          <span className="rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            You
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Role badge / selector */}
                    {canActOnMember && roleOptions.length > 0 ? (
                      <select
                        value={member.role}
                        onChange={(e) => onChangeRole?.(member.id, e.target.value as MemberRole)}
                        className="h-8 rounded-md border bg-background px-2 text-xs"
                      >
                        {roleOptions.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className={cn(
                          'inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium',
                          member.role === 'owner'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : member.role === 'admin'
                              ? 'border-sky-200 bg-sky-50 text-sky-700'
                              : 'border-border bg-muted text-muted-foreground',
                        )}
                      >
                        {ROLE_LABELS[member.role]}
                      </span>
                    )}

                    {/* Remove button */}
                    {canActOnMember && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={() => onRemove?.(member.id)}
                        title={`Remove ${member.name}`}
                      >
                        <svg
                          className="size-4"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                      </Button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Role legend */}
        <div className="border-t pt-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Role descriptions</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {(Object.entries(ROLE_DESCRIPTIONS) as [MemberRole, string][]).map(([role, desc]) => (
              <span key={role} className="text-[11px] text-muted-foreground">
                <span className="font-medium">{ROLE_LABELS[role]}</span> — {desc}
              </span>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
