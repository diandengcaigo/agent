'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export interface Org {
  id: string
  name: string
  avatar?: string
  memberCount?: number
  isOwner?: boolean
}

interface OrgSwitcherProps {
  orgs: Org[]
  currentOrgId: string | null
  onOrgChange: (orgId: string) => void
  className?: string
}

export function OrgSwitcher({ orgs, currentOrgId, onOrgChange, className }: OrgSwitcherProps) {
  const [open, setOpen] = useState(false)

  const currentOrg = orgs.find((o) => o.id === currentOrgId) ?? null

  const handleSelect = useCallback(
    (orgId: string) => {
      if (orgId === currentOrgId) return
      onOrgChange(orgId)
      setOpen(false)
    },
    [currentOrgId, onOrgChange],
  )

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className={cn(
          'inline-flex w-full items-center justify-between gap-2 rounded-md border border-border bg-background/80 px-3 text-left shadow-sm hover:bg-muted',
          className,
        )}
      >
        <span className="flex items-center gap-2 truncate py-1.5">
          {currentOrg ? (
            <>
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[11px] font-medium text-primary">
                {currentOrg.avatar ?? currentOrg.name.charAt(0).toUpperCase()}
              </span>
              <span className="truncate text-sm font-medium">{currentOrg.name}</span>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">Select organization</span>
          )}
        </span>
        <svg
          className="size-4 shrink-0 text-muted-foreground"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start">
        <DropdownMenuLabel>Organizations</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {orgs.length === 0 ? (
          <div className="px-2 py-4 text-center text-xs text-muted-foreground">No organizations found</div>
        ) : (
          orgs.map((org) => (
            <DropdownMenuItem
              key={org.id}
              onSelect={() => handleSelect(org.id)}
              className={cn(
                'flex items-center gap-3',
                org.id === currentOrgId && 'bg-accent font-medium',
              )}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-medium text-primary">
                {org.avatar ?? org.name.charAt(0).toUpperCase()}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm">{org.name}</span>
                {org.memberCount !== undefined && (
                  <span className="text-[11px] text-muted-foreground">{org.memberCount} members</span>
                )}
              </div>
              {org.isOwner && (
                <span className="rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  Owner
                </span>
              )}
              {org.id === currentOrgId && (
                <svg
                  className="size-4 shrink-0 text-primary"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Hook that provides org context: tracks the current org ID and exposes a list of orgs.
 * Updates project lists when orgId changes.
 */
export function useOrgContext(initialOrgs: Org[], defaultOrgId?: string) {
  const [orgs] = useState<Org[]>(initialOrgs)
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(defaultOrgId ?? initialOrgs[0]?.id ?? null)

  useEffect(() => {
    if (!currentOrgId && initialOrgs.length > 0) {
      setCurrentOrgId(initialOrgs[0].id)
    }
  }, [initialOrgs, currentOrgId])

  const changeOrg = useCallback((orgId: string) => {
    setCurrentOrgId(orgId)
  }, [])

  return {
    orgs,
    currentOrgId,
    currentOrg: orgs.find((o) => o.id === currentOrgId) ?? null,
    changeOrg,
  }
}
