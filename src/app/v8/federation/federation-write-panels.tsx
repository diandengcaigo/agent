'use client'

import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useRouter } from 'next/navigation'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

type FederationPartnerSummary = {
  id: string
  name: string
  status: string
  trustLevel: string
  evidenceCount: number
  boundaryVersion: number | null
  credentialStatus: string | null
  active: boolean
  sourceTrustDomainId: string | null
  meshRouteId: string | null
}

type SimpleNotice = {
  error?: string | null
  success?: string | null
}

type BoundaryCheck = {
  label: string
  result: string
  message: string
}

async function postJson<TBody extends object, TResponse = { error?: string; issues?: unknown }>(
  url: string,
  body: TBody,
  method = 'POST',
  headers?: Record<string, string>,
): Promise<TResponse> {
  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(headers ?? {}),
    },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as { error?: string; issues?: unknown }
  if (!response.ok) {
    throw new Error(payload.error ?? response.statusText)
  }
  return payload as TResponse
}

function useSelectedId<T extends { id: string }>(items: T[], initialId?: string) {
  const [selectedId, setSelectedId] = useState(initialId ?? '')
  useEffect(() => {
    if (!selectedId && items.length > 0) {
      setSelectedId(initialId ?? items[0].id)
    }
  }, [initialId, items, selectedId])
  return [selectedId, setSelectedId] as const
}

export function FederationOpsPanel({
  partners,
  organizationId,
  role,
  apiBase = '/api/v8/federation',
  writesEnabled,
  boundaryEnabled,
  credentialEnabled,
  evidencePackageEnabled,
  initialPartnerId,
}: {
  partners: FederationPartnerSummary[]
  organizationId: string
  role: 'viewer' | 'member' | 'admin' | 'owner'
  apiBase?: string
  writesEnabled: boolean
  boundaryEnabled: boolean
  credentialEnabled: boolean
  evidencePackageEnabled: boolean
  initialPartnerId?: string
}) {
  const router = useRouter()
  const [selectedPartnerId, setSelectedPartnerId] = useSelectedId(partners, initialPartnerId)
  const currentPartner = useMemo(
    () => partners.find((partner) => partner.id === selectedPartnerId) ?? partners[0] ?? null,
    [partners, selectedPartnerId],
  )
  const [notice, setNotice] = useState<SimpleNotice>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [boundaryChecks, setBoundaryChecks] = useState<BoundaryCheck[] | null>(null)

  const [partnerName, setPartnerName] = useState('Partner Validation Org')
  const [partnerType, setPartnerType] = useState('external')
  const [contactRef, setContactRef] = useState('partner-contact@example.com')
  const [sourceTrustDomainId, setSourceTrustDomainId] = useState('')
  const [meshRouteId, setMeshRouteId] = useState('')
  const [partnerNotes, setPartnerNotes] = useState('Controlled onboarding from the federation first POC.')

  const [evidenceType, setEvidenceType] = useState<'IDENTITY' | 'SECURITY_PROFILE' | 'DATA_HANDLING' | 'RUNTIME_CAPABILITY' | 'CONTACT' | 'INCIDENT_RESPONSE'>('IDENTITY')
  const [sourceRef, setSourceRef] = useState('partner-evidence://identity')
  const [checksum, setChecksum] = useState('partner-evidence-checksum')
  const [verificationStatus, setVerificationStatus] = useState<'pending' | 'verified' | 'warn' | 'failed'>('verified')
  const [evidenceNotes, setEvidenceNotes] = useState('Collected for partner onboarding.')

  const [allowedOrganizations, setAllowedOrganizations] = useState(organizationId)
  const [allowedProjects, setAllowedProjects] = useState('')
  const [allowedCapabilities, setAllowedCapabilities] = useState('project.read,task.submit')
  const [allowedTools, setAllowedTools] = useState('workspace:read')
  const [dataClassification, setDataClassification] = useState('internal')
  const [rateLimitProfile, setRateLimitProfile] = useState('standard')
  const [approvalProfile, setApprovalProfile] = useState('human-confirmation')
  const [boundaryExpiresAt, setBoundaryExpiresAt] = useState('')

  const [credentialType, setCredentialType] = useState('restricted')
  const [scopeHash, setScopeHash] = useState('scope-hash')
  const [credentialExpiresAt, setCredentialExpiresAt] = useState('')

  useEffect(() => {
    if (!currentPartner) return
    setSelectedPartnerId(currentPartner.id)
  }, [currentPartner, setSelectedPartnerId])

  async function createPartner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy('create-partner')
    setNotice({})
    try {
      const body = await postJson<
        {
          organizationId: string
          role: string
          name: string
          partnerType?: string
          contactRef?: string | null
          sourceTrustDomainId?: string | null
          meshRouteId?: string | null
          notes?: string | null
        },
        { partner: { id: string } }
      >(`${apiBase}/partners`, {
        organizationId,
        role,
        name: partnerName.trim(),
        partnerType: partnerType.trim() || 'external',
        contactRef: contactRef.trim() || null,
        sourceTrustDomainId: sourceTrustDomainId.trim() || null,
        meshRouteId: meshRouteId.trim() || null,
        notes: partnerNotes.trim() || null,
      }, 'POST', {
        'x-org-id': organizationId,
        'x-org-role': role,
      })
      setSelectedPartnerId(body.partner.id)
      setNotice({ success: `Created partner ${body.partner.id}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function submitEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentPartner) return
    setBusy('evidence')
    setNotice({})
    try {
      await postJson(
        `${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/evidence`,
        {
          organizationId,
          role,
          evidenceType,
          sourceRef: sourceRef.trim(),
          checksum: checksum.trim(),
          verificationStatus,
          notes: evidenceNotes.trim() || null,
        }, 'POST', {
          'x-org-id': organizationId,
          'x-org-role': role,
        },
      )
      setNotice({ success: `Evidence submitted for ${currentPartner.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function reviewPartner() {
    if (!currentPartner) return
    setBusy('review')
    setNotice({})
    try {
      await postJson(`${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/review`, {
        organizationId,
        role,
      }, 'POST', {
        'x-org-id': organizationId,
        'x-org-role': role,
      })
      setNotice({ success: `Trust review completed for ${currentPartner.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function updateBoundary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentPartner) return
    setBusy('boundary')
    setNotice({})
    try {
      await postJson(
        `${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/boundary`,
        {
          organizationId,
          role,
          allowedOrganizations: parseCsvList(allowedOrganizations),
          allowedProjects: parseCsvList(allowedProjects),
          allowedCapabilities: parseCsvList(allowedCapabilities),
          allowedTools: parseCsvList(allowedTools),
          dataClassification: dataClassification.trim() || 'internal',
          rateLimitProfile: rateLimitProfile.trim() || 'standard',
          approvalProfile: approvalProfile.trim() || 'human-confirmation',
          expiresAt: parseDateValue(boundaryExpiresAt),
        }, 'POST', {
          'x-org-id': organizationId,
          'x-org-role': role,
        },
      )
      setNotice({ success: `Boundary updated for ${currentPartner.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function issueCredential() {
    if (!currentPartner) return
    setBusy('credential')
    setNotice({})
    try {
      await postJson(`${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/credentials`, {
        organizationId,
        role,
        credentialType: credentialType.trim() || 'restricted',
        scopeHash: scopeHash.trim(),
        expiresAt: parseDateValue(credentialExpiresAt),
      }, 'POST', {
        'x-org-id': organizationId,
        'x-org-role': role,
      })
      setNotice({ success: `Credential issued for ${currentPartner.name}` })
      router.refresh()
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  async function runAction(action: 'activate' | 'suspend' | 'resume' | 'revoke' | 'test-boundary') {
    if (!currentPartner) return
    setBusy(action)
    setNotice({})
    setBoundaryChecks(null)
    try {
      if (action === 'test-boundary') {
        const payload = await postJson<
          { organizationId: string; role: string; scenario: 'baseline' | 'post-suspend' | 'post-expiry' },
          { verification: { checks: BoundaryCheck[]; result: string } }
        >(`${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/test-boundary`, {
          organizationId,
          role,
          scenario: 'baseline',
        }, 'POST', {
          'x-org-id': organizationId,
          'x-org-role': role,
        })
        setBoundaryChecks(payload.verification.checks)
        setNotice({ success: `Boundary verification completed for ${currentPartner.name}` })
      } else {
        await postJson(`${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/${action}`, {
          organizationId,
          role,
        }, 'POST', {
          'x-org-id': organizationId,
          'x-org-role': role,
        })
        setNotice({ success: `${action} submitted for ${currentPartner.name}` })
        router.refresh()
      }
    } catch (err) {
      setNotice({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(null)
    }
  }

  const evidencePackageHref = currentPartner
    ? `${apiBase}/partners/${encodeURIComponent(currentPartner.id)}/evidence-package?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`
    : apiBase

  return (
    <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle>Partner onboarding</CardTitle>
          <CardDescription className="text-slate-300">
            创建伙伴，提交证据，执行确定性信任审查，再配置边界和凭据。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form className="grid gap-4" onSubmit={(event) => void createPartner(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Partner name">
                <Input value={partnerName} onChange={(event) => setPartnerName(event.currentTarget.value)} />
              </Field>
              <Field label="Partner type">
                <Input value={partnerType} onChange={(event) => setPartnerType(event.currentTarget.value)} />
              </Field>
              <Field label="Contact ref">
                <Input value={contactRef} onChange={(event) => setContactRef(event.currentTarget.value)} />
              </Field>
              <Field label="Trust domain id">
                <Input value={sourceTrustDomainId} onChange={(event) => setSourceTrustDomainId(event.currentTarget.value)} />
              </Field>
              <Field label="Mesh route id">
                <Input value={meshRouteId} onChange={(event) => setMeshRouteId(event.currentTarget.value)} />
              </Field>
              <Field label="Notes">
                <Input value={partnerNotes} onChange={(event) => setPartnerNotes(event.currentTarget.value)} />
              </Field>
            </div>
            <Button type="submit" disabled={busy === 'create-partner' || !writesEnabled} className="w-fit">
              Create partner
            </Button>
          </form>

          <form className="grid gap-4 border-t border-white/10 pt-4" onSubmit={(event) => void submitEvidence(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Evidence type">
                <select
                  value={evidenceType}
                  onChange={(event) => setEvidenceType(event.currentTarget.value as typeof evidenceType)}
                  className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none"
                >
                  {['IDENTITY', 'SECURITY_PROFILE', 'DATA_HANDLING', 'RUNTIME_CAPABILITY', 'CONTACT', 'INCIDENT_RESPONSE'].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Source ref">
                <Input value={sourceRef} onChange={(event) => setSourceRef(event.currentTarget.value)} />
              </Field>
              <Field label="Checksum">
                <Input value={checksum} onChange={(event) => setChecksum(event.currentTarget.value)} />
              </Field>
              <Field label="Verification">
                <select
                  value={verificationStatus}
                  onChange={(event) => setVerificationStatus(event.currentTarget.value as typeof verificationStatus)}
                  className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none"
                >
                  {['pending', 'verified', 'warn', 'failed'].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Evidence notes">
              <Textarea value={evidenceNotes} onChange={(event) => setEvidenceNotes(event.currentTarget.value)} className="min-h-20" />
            </Field>
            <Button type="submit" disabled={busy === 'evidence' || !writesEnabled || !currentPartner} className="w-fit">
              Submit evidence
            </Button>
          </form>

          <form className="grid gap-4 border-t border-white/10 pt-4" onSubmit={(event) => void updateBoundary(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Allowed organizations">
                <Input value={allowedOrganizations} onChange={(event) => setAllowedOrganizations(event.currentTarget.value)} />
              </Field>
              <Field label="Allowed projects">
                <Input value={allowedProjects} onChange={(event) => setAllowedProjects(event.currentTarget.value)} />
              </Field>
              <Field label="Allowed capabilities">
                <Input value={allowedCapabilities} onChange={(event) => setAllowedCapabilities(event.currentTarget.value)} />
              </Field>
              <Field label="Allowed tools">
                <Input value={allowedTools} onChange={(event) => setAllowedTools(event.currentTarget.value)} />
              </Field>
              <Field label="Data classification">
                <Input value={dataClassification} onChange={(event) => setDataClassification(event.currentTarget.value)} />
              </Field>
              <Field label="Rate limit profile">
                <Input value={rateLimitProfile} onChange={(event) => setRateLimitProfile(event.currentTarget.value)} />
              </Field>
              <Field label="Approval profile">
                <Input value={approvalProfile} onChange={(event) => setApprovalProfile(event.currentTarget.value)} />
              </Field>
              <Field label="Boundary expires at">
                <Input value={boundaryExpiresAt} onChange={(event) => setBoundaryExpiresAt(event.currentTarget.value)} placeholder="unix ms" />
              </Field>
            </div>
            <Button type="submit" disabled={busy === 'boundary' || !boundaryEnabled || !currentPartner} className="w-fit">
              Save boundary
            </Button>
          </form>

          <form className="grid gap-4 border-t border-white/10 pt-4" onSubmit={(event) => { event.preventDefault(); void issueCredential() }}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Credential type">
                <Input value={credentialType} onChange={(event) => setCredentialType(event.currentTarget.value)} />
              </Field>
              <Field label="Scope hash">
                <Input value={scopeHash} onChange={(event) => setScopeHash(event.currentTarget.value)} />
              </Field>
              <Field label="Credential expires at">
                <Input value={credentialExpiresAt} onChange={(event) => setCredentialExpiresAt(event.currentTarget.value)} placeholder="unix ms" />
              </Field>
            </div>
            <Button type="submit" disabled={busy === 'credential' || !credentialEnabled || !currentPartner} className="w-fit">
              Issue credential
            </Button>
          </form>

          <div className="grid gap-3 border-t border-white/10 pt-4 md:grid-cols-2 xl:grid-cols-3">
            {[
              ['activate', 'Activate partner'],
              ['suspend', 'Suspend partner'],
              ['resume', 'Resume partner'],
              ['revoke', 'Revoke partner'],
              ['test-boundary', 'Test boundary'],
            ].map(([key, label]) => (
              <Button
                key={key}
                type="button"
                disabled={busy === key || !currentPartner || !writesEnabled}
                onClick={() => void runAction(key as 'activate' | 'suspend' | 'resume' | 'revoke' | 'test-boundary')}
                variant={key === 'test-boundary' ? 'outline' : 'default'}
                className="justify-center"
              >
                {label}
              </Button>
            ))}
            <Button type="button" disabled={busy === 'review' || !currentPartner || !writesEnabled} onClick={() => void reviewPartner()} className="justify-center">
              Run trust review
            </Button>
          </div>

          <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
            {currentPartner && evidencePackageEnabled ? (
              <a
                href={evidencePackageHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:border-sky-300/30 hover:bg-white/15"
              >
                Open evidence package
              </a>
            ) : (
              <span className="inline-flex items-center justify-center rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-400">
                Open evidence package
              </span>
            )}
          </div>

          <Notice notice={notice} />
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle>Selected partner</CardTitle>
          <CardDescription className="text-slate-300">
            当前 selection 的状态、边界和证据结果。
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="grid gap-2 text-sm text-slate-200">
            <span className="text-xs uppercase tracking-[0.22em] text-slate-400">Partner</span>
            <select
              value={selectedPartnerId}
              onChange={(event) => setSelectedPartnerId(event.currentTarget.value)}
              className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none"
            >
              <option value="">Select a partner</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
          </label>

          {currentPartner ? (
            <div className="space-y-4">
              <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                <div className="text-lg font-semibold text-white">{currentPartner.name}</div>
                <p className="mt-1 text-sm text-slate-300">
                  {currentPartner.status} · trust {currentPartner.trustLevel} · {currentPartner.credentialStatus ?? 'no credential'}
                </p>
                <div className="mt-4 grid gap-2 text-sm text-slate-300">
                  <div>Evidence: {currentPartner.evidenceCount}</div>
                  <div>Boundary version: {currentPartner.boundaryVersion ?? 'none'}</div>
                  <div>Source trust domain: {currentPartner.sourceTrustDomainId ?? 'none'}</div>
                  <div>Mesh route: {currentPartner.meshRouteId ?? 'none'}</div>
                </div>
              </div>

              {boundaryChecks ? (
                <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Boundary verification</div>
                  <div className="mt-3 grid gap-2">
                    {boundaryChecks.map((check) => (
                      <div key={check.label} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="font-medium text-white">{check.label}</div>
                          <div className="text-xs uppercase tracking-[0.18em] text-slate-300">{check.result}</div>
                        </div>
                        <p className="mt-1 text-xs leading-6 text-slate-300">{check.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4">
                <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flags</div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {[
                    ['v8.federation.enabled', true],
                    ['v8.federation.partnerOnboarding', writesEnabled],
                    ['v8.federation.boundaryEnforcement', boundaryEnabled],
                    ['v8.federation.credentialIssuance', credentialEnabled],
                    ['v8.federation.evidencePackage', evidencePackageEnabled],
                  ].map(([label, enabled]) => (
                    <div key={label as string} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                      <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                      <div className="mt-1 text-sm font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
              No partner is selected yet. Create a partner to start onboarding.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="grid gap-2 text-sm text-slate-200">
      <span className="text-xs uppercase tracking-[0.22em] text-slate-400">{label}</span>
      {children}
    </label>
  )
}

function Notice({ notice }: { notice: SimpleNotice }) {
  if (!notice.error && !notice.success) return null
  return (
    <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-4 text-sm">
      {notice.error ? <div className="text-rose-200">{notice.error}</div> : null}
      {notice.success ? <div className="text-emerald-200">{notice.success}</div> : null}
    </div>
  )
}

function parseCsvList(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  )
}

function parseDateValue(value: string): number | null {
  const numeric = Number(value.trim())
  return Number.isFinite(numeric) && numeric > 0 ? Math.floor(numeric) : null
}
