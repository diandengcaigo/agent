'use client'

import { Loader2, PackageCheck, PackagePlus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

import type { IndustryPackCatalogItem, IndustryPackInstallationView, IndustryPackValidation } from '@/server/v8/industry-packs'

export function IndustryPackActions({
  organizationId,
  role,
  pack,
  installation,
  initialValidation,
  canMutate,
}: {
  organizationId: string
  role: string
  pack: IndustryPackCatalogItem
  installation: IndustryPackInstallationView | null
  initialValidation: IndustryPackValidation
  canMutate: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [validation, setValidation] = useState(initialValidation)
  const [feedback, setFeedback] = useState<string | null>(null)

  const primaryState = useMemo(() => {
    if (!installation) return 'not installed'
    if (installation.isActive) return 'active'
    if (installation.installation.status === 'inactive') return 'inactive'
    if (installation.installation.status === 'uninstalled') return 'uninstalled'
    return 'installed'
  }, [installation])

  async function request(action: 'validate' | 'install' | 'activate' | 'deactivate' | 'uninstall') {
    setFeedback(null)
    try {
      const response = await fetch(`/api/v8/industry-packs/${pack.slug}/${action}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-org-id': organizationId,
          'x-org-role': role,
        },
        body: action === 'validate' ? JSON.stringify({}) : JSON.stringify({ installedBy: 'local-user' }),
      })
      const payload = (await response.json().catch(() => ({}))) as {
        validation?: IndustryPackValidation
        installation?: IndustryPackInstallationView
        error?: string
      }
      if (!response.ok) {
        throw new Error(payload.error ?? response.statusText)
      }
      if (payload.validation) {
        setValidation(payload.validation)
      }
      setFeedback(
        action === 'validate'
          ? `Validation ${payload.validation?.status ?? 'PASS'}`
          : action === 'install'
            ? 'Installation recorded'
            : action === 'activate'
              ? 'Pack activated'
              : action === 'deactivate'
                ? 'Pack deactivated'
                : 'Pack uninstalled',
      )
      router.refresh()
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : String(error))
    }
  }

  const buttonClass = 'min-w-36'

  return (
    <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
      <div className="rounded-[1.5rem] border border-white/10 bg-black/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Installation</div>
            <div className="mt-2 text-lg font-semibold text-white">State: {primaryState}</div>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {validation.status}
          </Badge>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Button variant="outline" className={buttonClass} onClick={() => startTransition(() => void request('validate'))} disabled={isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
            Validate
          </Button>
          <Button className={buttonClass} onClick={() => startTransition(() => void request('install'))} disabled={isPending || !canMutate}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <PackagePlus className="size-4" />}
            Install
          </Button>
          <Button variant="secondary" className={buttonClass} onClick={() => startTransition(() => void request('activate'))} disabled={isPending || !canMutate}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <PackageCheck className="size-4" />}
            Activate
          </Button>
          <Button variant="secondary" className={buttonClass} onClick={() => startTransition(() => void request('deactivate'))} disabled={isPending || !canMutate}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Deactivate
          </Button>
          <Button variant="destructive" className={buttonClass} onClick={() => startTransition(() => void request('uninstall'))} disabled={isPending || !canMutate}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            Uninstall
          </Button>
          <Link
            href={`/projects/new?template=${encodeURIComponent(pack.slug)}&industryPackId=${encodeURIComponent(pack.id)}`}
            className="inline-flex min-w-36 items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:border-sky-300/30 hover:bg-white/10"
          >
            Create project
          </Link>
        </div>

        {feedback ? <p className="mt-4 text-sm text-slate-300">{feedback}</p> : null}
        {!canMutate ? <p className="mt-3 text-xs uppercase tracking-[0.2em] text-slate-400">Mutation actions remain disabled until installation flag is on.</p> : null}
      </div>

      <div className="rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
        <div className="text-xs uppercase tracking-[0.24em] text-slate-400">Validation result</div>
        <div className="mt-2 text-lg font-semibold text-white">{validation.targetProjectTemplate}</div>
        <div className="mt-4 grid gap-2">
          {validation.checks.map((check) => (
            <div key={check.label} className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-medium text-white">{check.label}</div>
                <Badge variant="outline" className="border-white/15 text-slate-200">
                  {check.result}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-6 text-slate-300">{check.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
