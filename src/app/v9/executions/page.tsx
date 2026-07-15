import Link from 'next/link'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveFederatedExecutionGateState } from '@/server/v9/federated-execution'
import {
  getFederatedExecutionSnapshot,
  type FederatedApprovalEntry,
  type FederatedArtifactEntry,
  type FederatedEvidenceEntry,
  type FederatedExecutionEntry,
  type FederatedExecutionRole,
  type FederatedRecoveryEntry,
} from '@/server/v9/federated-execution'

import { V8HeroPanel, V8SectionPanel, V8Shell } from '../../v8/v8-ui'

export const dynamic = 'force-dynamic'

type FederatedExecutionSearchParams = {
  orgId?: string
  role?: string
  q?: string
  executionId?: string
  approvalId?: string
  artifactId?: string
  evidenceId?: string
  status?: string
  v8Federation?: string
  v9FederatedExecution?: string
}

export default async function V9ExecutionsPage({
  searchParams,
}: {
  searchParams?: Promise<FederatedExecutionSearchParams>
}) {
  const params = (await searchParams) ?? {}
  const headerList = await headers()
  const v8FeatureFlags = getV8FeatureFlags()
  const v9FeatureFlags = getV9FeatureFlags()
  const organizationId = params.orgId?.trim() || headerList.get('x-org-id')?.trim() || 'local-user'
  const role = normalizeRole(params.role ?? headerList.get('x-org-role') ?? 'member')
  const query = params.q?.trim() ?? ''
  const gate = resolveFederatedExecutionGateState(v8FeatureFlags, v9FeatureFlags, {
    v8Federation: params.v8Federation ?? null,
    v9FederatedExecution: params.v9FederatedExecution ?? null,
  })

  if (!gate.v8FederationEnabled || !gate.v9FederatedExecutionEnabled) {
    return (
      <V8Shell>
        <V8HeroPanel
          kicker="WP3"
          title="Federated Execution and Evidence Exchange"
          titleAccent="first POC"
          summary="This read-first projection composes task runtime, approval, artifact, and evidence references on top of V8 federation sources. It stays default-off until both the federation gate and the V9 execution gate are explicitly enabled."
          primaryHref="/docs/v9/v9-wp3-scope-intake-record"
          primaryLabel="Open scope intake"
          secondaryHref="/v9/supply-chain"
          secondaryLabel="Open supply chain"
          metrics={[
            { label: 'Route', value: '/v9/executions', hint: 'projection surface' },
            { label: 'Mode', value: 'locked', hint: 'dual default-off gate' },
            { label: 'Sources', value: '5', hint: 'V8 reuse inputs' },
          ]}
          sideTitle="Execution scope"
          sideItems={[
            `Org: ${organizationId}`,
            `Role: ${role}`,
            'Execution, approval, artifact, and evidence projections remain hidden until the gate turns on.',
          ]}
          sideStats={[
            { label: 'Gate', value: 'v8.federation.enabled + v9.federatedExecution.enabled', hint: 'existing flag runtime only' },
            { label: 'Runtime', value: 'none', hint: 'projection only' },
            { label: 'Metering', value: 'off', hint: 'no commerce path' },
          ]}
        />

        <V8SectionPanel
          kicker="Gate"
          title="Execution route is locked"
          summary="The surface remains unavailable by default. Enabling federation and the V9 execution flag is required before the projection can render."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.25rem] border border-amber-400/20 bg-amber-500/10 p-5 text-amber-50">
              <div className="text-xs uppercase tracking-[0.22em] text-amber-100/80">Availability</div>
              <div className="mt-2 text-lg font-semibold">Federated execution disabled</div>
              <p className="mt-3 text-sm leading-6 text-amber-50/85">
                The route stays hidden until both the existing federation feature flag and the V9 execution feature flag are enabled.
              </p>
            </div>
            <div className="rounded-[1.25rem] border border-white/10 bg-black/20 p-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-400">Feature flag</div>
              <div className="mt-3 grid gap-2">
                {[
                  ['v8.federation.enabled', v8FeatureFlags.federationEnabled],
                  ['v9.federatedExecution.enabled', v9FeatureFlags.federatedExecutionEnabled],
                ].map(([label, enabled]) => (
                  <div key={label as string} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
                    <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">{label as string}</div>
                    <div className="mt-1 text-sm font-semibold text-white">{enabled ? 'ON' : 'OFF'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </V8SectionPanel>
      </V8Shell>
    )
  }

  const snapshot = await getFederatedExecutionSnapshot(
    { organizationId, role },
    {
      query,
      executionId: params.executionId?.trim(),
      approvalId: params.approvalId?.trim(),
      artifactId: params.artifactId?.trim(),
      evidenceId: params.evidenceId?.trim(),
      status: params.status?.trim(),
    },
  )

  return (
    <V8Shell>
      <V8HeroPanel
        kicker="WP3"
        title="Federated Execution and Evidence Exchange"
        titleAccent="first POC"
        summary="A read-first org-scoped projection of execution requests, approvals, artifacts, and evidence. It reuses V8 federation, task runtime, approval, and artifact sources without creating a new runtime or commerce path."
        primaryHref="/docs/v9/v9-wp3-scope-intake-record"
        primaryLabel="Open scope intake"
        secondaryHref="/v9/supply-chain"
        secondaryLabel="Open supply chain"
        metrics={[
          { label: 'Executions', value: String(snapshot.summary.executions), hint: 'visible projections' },
          { label: 'Approvals', value: String(snapshot.summary.approvals), hint: 'approval records' },
          { label: 'Evidence', value: String(snapshot.summary.evidence), hint: 'verifiable lineage' },
        ]}
        sideTitle="Scope"
        sideItems={[
          `Org: ${organizationId}`,
          `Role: ${role}`,
          'Search execution, approval, artifact, and evidence projections across the approved control-plane boundary.',
        ]}
        sideStats={[
          { label: 'Route', value: '/v9/executions', hint: 'canonical surface' },
          { label: 'Mode', value: 'projection', hint: 'read-only first slice' },
          { label: 'Runtime', value: 'none', hint: 'no dispatch / settlement' },
        ]}
      />

      <V8SectionPanel
        kicker="Filter"
        title="Search the execution projection"
        summary="Filters stay within the visible organization scope and only refine projected records."
      >
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" method="get">
          <div className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="orgId" value={organizationId} />
            <input type="hidden" name="role" value={role} />
            {params.v8Federation ? <input type="hidden" name="v8Federation" value={params.v8Federation} /> : null}
            {params.v9FederatedExecution ? (
              <input type="hidden" name="v9FederatedExecution" value={params.v9FederatedExecution} />
            ) : null}
            {params.status ? <input type="hidden" name="status" value={params.status} /> : null}
            <Input
              name="q"
              defaultValue={query}
              placeholder="Search executions, approvals, artifacts, evidence, or provider labels"
              aria-label="Search executions"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
            <Input
              name="executionId"
              defaultValue={params.executionId ?? ''}
              placeholder="Selected execution id"
              aria-label="Selected execution id"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
            <Input
              name="approvalId"
              defaultValue={params.approvalId ?? ''}
              placeholder="Selected approval id"
              aria-label="Selected approval id"
              className="h-11 rounded-2xl border-white/10 bg-white/5 text-white placeholder:text-slate-400"
            />
          </div>
          <div className="flex gap-3">
            <Button type="submit" className="h-11 rounded-2xl px-5">
              Search
            </Button>
            <Link
              href={`/v9/executions?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
              className="inline-flex h-11 items-center justify-center rounded-2xl border border-border bg-background/80 px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted dark:border-input dark:bg-input/30 dark:hover:bg-input/50"
            >
              Reset
            </Link>
          </div>
        </form>
      </V8SectionPanel>

      <V8SectionPanel
        kicker="Projection"
        title="Execution, approval, artifact, and evidence tabs"
        summary="The tabs keep execution coordination, approvals, artifacts, and evidence separate while sharing the same org-scoped source boundary."
      >
        <Tabs defaultValue="executions" className="space-y-5">
          <TabsList className="w-full justify-start gap-2 rounded-[1.25rem] bg-white/5 p-2">
            <TabsTrigger value="executions" className="rounded-full px-4 py-2 text-sm">
              Executions
            </TabsTrigger>
            <TabsTrigger value="approvals" className="rounded-full px-4 py-2 text-sm">
              Approvals
            </TabsTrigger>
            <TabsTrigger value="artifacts" className="rounded-full px-4 py-2 text-sm">
              Artifacts
            </TabsTrigger>
            <TabsTrigger value="evidence" className="rounded-full px-4 py-2 text-sm">
              Evidence
            </TabsTrigger>
            <TabsTrigger value="lineage" className="rounded-full px-4 py-2 text-sm">
              Lineage
            </TabsTrigger>
            <TabsTrigger value="recovery" className="rounded-full px-4 py-2 text-sm">
              Recovery
            </TabsTrigger>
          </TabsList>

          <TabsContent value="executions" className="mt-0">
            <div className="grid gap-4">
              {snapshot.executions.length > 0 ? (
                snapshot.executions.map((execution) => (
                  <ExecutionCard
                    key={execution.id}
                    execution={execution}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState title="No executions matched" message="No projected execution records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="approvals" className="mt-0">
            <div className="grid gap-4">
              {snapshot.approvals.length > 0 ? (
                snapshot.approvals.map((approval) => (
                  <ApprovalCard
                    key={approval.id}
                    approval={approval}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState title="No approvals matched" message="No projected approval records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="artifacts" className="mt-0">
            <div className="grid gap-4">
              {snapshot.artifacts.length > 0 ? (
                snapshot.artifacts.map((artifact) => (
                  <ArtifactCard
                    key={artifact.id}
                    artifact={artifact}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState title="No artifacts matched" message="No projected artifact records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="evidence" className="mt-0">
            <div className="grid gap-4">
              {snapshot.evidence.length > 0 ? (
                snapshot.evidence.map((evidence) => (
                  <EvidenceCard
                    key={evidence.id}
                    evidence={evidence}
                    organizationId={organizationId}
                    role={role}
                  />
                ))
              ) : (
                <EmptyState title="No evidence matched" message="No projected evidence records matched the current filter set." />
              )}
            </div>
          </TabsContent>

          <TabsContent value="lineage" className="mt-0">
            <div className="grid gap-4 md:grid-cols-2">
              <LineagePanel
                title="Partner sources"
                summary="V8 federation, partner onboarding, trust, and credential sources."
                items={snapshot.references.partnerSources}
              />
              <LineagePanel
                title="Runtime sources"
                summary="Project tasks, approvals, dispatch, task events, and evidence sources."
                items={snapshot.references.runtimeSources}
              />
              <LineagePanel
                title="Artifact sources"
                summary="Artifact and provenance sources that keep returned assets traceable."
                items={snapshot.references.artifactSources}
              />
              <LineagePanel
                title="Evidence sources"
                summary="Task events, provenance records, and audit lineage sources."
                items={snapshot.references.evidenceSources}
              />
            </div>
          </TabsContent>

          <TabsContent value="recovery" className="mt-0">
            <div className="grid gap-4">
              {snapshot.recovery ? (
                <RecoveryCard recovery={snapshot.recovery} />
              ) : (
                <EmptyState title="No recovery selected" message="Select an execution with a recovery context to review checkpoint and replay evidence." />
              )}
            </div>
          </TabsContent>
        </Tabs>
      </V8SectionPanel>

      <div className="grid gap-8 xl:grid-cols-[1fr_1fr]">
        <DetailPanel
          title="Selected execution"
          kicker="Dispatch"
          summary="The projection keeps execution, approval, artifact, and evidence references bound together."
        >
          {snapshot.selectedExecution ? (
            <ExecutionDetail execution={snapshot.selectedExecution} />
          ) : (
            <EmptyState title="No execution selected" message="Select an execution by passing executionId in the query string." />
          )}
        </DetailPanel>

        <DetailPanel
          title="Selected evidence"
          kicker="Verification"
          summary="Evidence remains verifiable without exposing raw input or secrets."
        >
          {snapshot.selectedEvidence ? (
            <EvidenceDetail evidence={snapshot.selectedEvidence} />
          ) : (
            <EmptyState title="No evidence selected" message="Select an evidence record by passing evidenceId in the query string." />
          )}
        </DetailPanel>
      </div>
    </V8Shell>
  )
}

function ExecutionCard({
  execution,
  organizationId,
  role,
}: {
  execution: FederatedExecutionEntry
  organizationId: string
  role: FederatedExecutionRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{execution.taskTitle}</CardTitle>
            <CardDescription className="text-slate-300">{execution.projectName}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {execution.executionStatus}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Project status: {execution.projectStatus}</div>
        <div>Approval status: {execution.approvalStatus}</div>
        <div>Provider org: {execution.providerOrganizationId}</div>
        <div>Provider partner: {execution.providerPartnerLabel}</div>
        <div>Revocation: {execution.revocationStatus}</div>
        <div>Artifacts: {execution.artifactCount}</div>
        <div>Evidence: {execution.evidenceCount}</div>
        <div>Updated: {formatTime(execution.updatedAt)}</div>
        <div>{execution.summary}</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/executions?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&executionId=${encodeURIComponent(execution.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          <Link
            href={`/api/v9/executions/${encodeURIComponent(execution.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Open API
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function ApprovalCard({
  approval,
  organizationId,
  role,
}: {
  approval: FederatedApprovalEntry
  organizationId: string
  role: FederatedExecutionRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{approval.projectName}</CardTitle>
            <CardDescription className="text-slate-300">{approval.taskTitle ?? 'Execution approval'}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {approval.status}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Risk level: {approval.riskLevel}</div>
        <div>Provider org: {approval.providerOrganizationId}</div>
        <div>Provider partner: {approval.providerPartnerLabel}</div>
        <div>Request: {approval.requestSummary}</div>
        <div>Resolved by: {approval.resolvedBy ?? 'unresolved'}</div>
        <div>Decision reason: {approval.decisionReason ?? 'none'}</div>
        <div>Resolved: {formatTime(approval.resolvedAt)}</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/executions?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&approvalId=${encodeURIComponent(approval.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          <Link
            href={`/api/v9/executions/approvals/${encodeURIComponent(approval.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Open API
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function ArtifactCard({
  artifact,
  organizationId,
  role,
}: {
  artifact: FederatedArtifactEntry
  organizationId: string
  role: FederatedExecutionRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{artifact.title}</CardTitle>
            <CardDescription className="text-slate-300">{artifact.projectName}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {artifact.type}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Version: {artifact.version}</div>
        <div>Provenance: {artifact.provenanceStatus}</div>
        <div>Source reference: {artifact.sourceReference}</div>
        <div>Source kind: {artifact.sourceKind}</div>
        <div>Return status: {artifact.returnStatus ?? 'pending'}</div>
        <div>Accepted: {formatTime(artifact.acceptedAt)}</div>
        <div>Created by: {artifact.createdByAgentId}</div>
        <div>Created: {formatTime(artifact.createdAt)}</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/executions?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&artifactId=${encodeURIComponent(artifact.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          <Link
            href={`/api/v9/executions/artifacts/${encodeURIComponent(artifact.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Open API
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function EvidenceCard({
  evidence,
  organizationId,
  role,
}: {
  evidence: FederatedEvidenceEntry
  organizationId: string
  role: FederatedExecutionRole
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader className="space-y-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">{evidence.sourceReference}</CardTitle>
            <CardDescription className="text-slate-300">{evidence.projectName}</CardDescription>
          </div>
          <Badge variant="outline" className="border-white/15 text-slate-200">
            {evidence.kind}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-300">
        <div>Summary: {evidence.summary}</div>
        <div>Signature status: {evidence.signatureStatus}</div>
        <div>Execution id: {evidence.executionId ?? 'none'}</div>
        <div>Approval id: {evidence.approvalId ?? 'none'}</div>
        <div>Artifact id: {evidence.artifactId ?? 'none'}</div>
        <div>Task id: {evidence.taskId ?? 'none'}</div>
        <div>Run id: {evidence.runId ?? 'none'}</div>
        <div>Created: {formatTime(evidence.createdAt)}</div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href={`/v9/executions?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}&evidenceId=${encodeURIComponent(evidence.id)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Inspect
          </Link>
          <Link
            href={`/api/v9/executions/evidence/${encodeURIComponent(evidence.id)}?orgId=${encodeURIComponent(organizationId)}&role=${encodeURIComponent(role)}`}
            className="inline-flex rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-white/10"
          >
            Open API
          </Link>
        </div>
      </CardContent>
    </Card>
  )
}

function DetailPanel({
  kicker,
  title,
  summary,
  children,
}: {
  kicker: string
  title: string
  summary: string
  children: ReactNode
}) {
  return (
    <V8SectionPanel kicker={kicker} title={title} summary={summary}>
      {children}
    </V8SectionPanel>
  )
}

function ExecutionDetail({ execution }: { execution: FederatedExecutionEntry }) {
  return (
    <div className="grid gap-4">
          <Card className="border-white/10 bg-white/5 text-slate-50">
            <CardHeader>
              <CardTitle className="text-base">{execution.taskTitle}</CardTitle>
              <CardDescription className="text-slate-300">
                {execution.projectName} · {execution.kind}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Execution status: {execution.executionStatus}</div>
          <div>Approval status: {execution.approvalStatus}</div>
          <div>Provider org: {execution.providerOrganizationId}</div>
          <div>Provider partner: {execution.providerPartnerLabel}</div>
          <div>Revocation status: {execution.revocationStatus}</div>
          <div>Credential boundary: {execution.credentialBoundary ?? 'none'}</div>
          <div>Input classification: {execution.inputClassification ?? 'none'}</div>
          <div>Execution window: {execution.executionTimeWindow ?? 'none'}</div>
          <div>Partner status: {execution.partnerStatus ?? 'none'}</div>
          <div>Capability status: {execution.capabilityStatus ?? 'none'}</div>
          <div>Replay reference: {execution.replayReference ?? 'none'}</div>
          <div>Artifacts: {execution.artifactCount}</div>
          <div>Evidence: {execution.evidenceCount}</div>
          <div>Created: {formatTime(execution.createdAt)}</div>
          <div>Updated: {formatTime(execution.updatedAt)}</div>
          <div>{execution.summary}</div>
        </CardContent>
      </Card>
    </div>
  )
}

function EvidenceDetail({ evidence }: { evidence: FederatedEvidenceEntry }) {
  return (
    <div className="grid gap-4">
      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">{evidence.sourceReference}</CardTitle>
          <CardDescription className="text-slate-300">
            {evidence.projectName} · {evidence.kind}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Summary: {evidence.summary}</div>
          <div>Signature status: {evidence.signatureStatus}</div>
          <div>Execution id: {evidence.executionId ?? 'none'}</div>
          <div>Approval id: {evidence.approvalId ?? 'none'}</div>
          <div>Artifact id: {evidence.artifactId ?? 'none'}</div>
          <div>Task id: {evidence.taskId ?? 'none'}</div>
          <div>Run id: {evidence.runId ?? 'none'}</div>
          <div>Replay reference: {evidence.replayReference ?? 'none'}</div>
          <div>Anomaly status: {evidence.anomalyStatus ?? 'ok'}</div>
          <div>Actor type: {evidence.actorType ?? 'none'}</div>
          <div>Actor id: {evidence.actorId ?? 'none'}</div>
          <div>Created: {formatTime(evidence.createdAt)}</div>
        </CardContent>
      </Card>
    </div>
  )
}

function RecoveryCard({ recovery }: { recovery: FederatedRecoveryEntry }) {
  return (
    <div className="grid gap-4">
      <Card className="border-white/10 bg-white/5 text-slate-50">
        <CardHeader>
          <CardTitle className="text-base">{recovery.projectName}</CardTitle>
          <CardDescription className="text-slate-300">
            Execution {recovery.executionId} · recovery record {recovery.id}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm text-slate-300">
          <div>Generated: {formatTime(recovery.generatedAt)}</div>
          <div>Checkpoint count: {recovery.checkpointCount}</div>
          <div>Decision count: {recovery.decisionCount}</div>
          <div>Replay reference: {recovery.replayReference ?? 'none'}</div>
          <div>Expired lease task ids: {formatInlineList(recovery.snapshot.expiredLeaseTaskIds)}</div>
          <div>Failed task ids: {formatInlineList(recovery.snapshot.failedTaskIds)}</div>
          <div>Pending approval ids: {formatInlineList(recovery.snapshot.pendingApprovalIds)}</div>
          <div>Latest event ordinal: {recovery.snapshot.latestEventOrdinal ?? 'none'}</div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-white/10 bg-white/5 text-slate-50">
          <CardHeader>
            <CardTitle className="text-base">Recovery checkpoints</CardTitle>
            <CardDescription className="text-slate-300">Bounded checkpoints that can be used to replay or resume the execution boundary.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm text-slate-300">
            {recovery.checkpoints.length > 0 ? (
              recovery.checkpoints.map((checkpoint) => (
                <div key={checkpoint.id} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="font-medium text-white">{checkpoint.label}</div>
                  <div className="mt-1">Summary: {checkpoint.summary ?? 'none'}</div>
                  <div>Created by: {checkpoint.createdBy}</div>
                  <div>Created: {formatTime(checkpoint.createdAt)}</div>
                </div>
              ))
            ) : (
              <EmptyState title="No checkpoints" message="This execution has no recorded recovery checkpoints." />
            )}
          </CardContent>
        </Card>

        <Card className="border-white/10 bg-white/5 text-slate-50">
          <CardHeader>
            <CardTitle className="text-base">Recovery decisions</CardTitle>
            <CardDescription className="text-slate-300">Recovery actions that kept replay and retry inside the approved policy boundary.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm text-slate-300">
            {recovery.decisions.length > 0 ? (
              recovery.decisions.map((decision) => (
                <div key={decision.id} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="font-medium text-white">{decision.action}</div>
                  <div className="mt-1">Status: {decision.status}</div>
                  <div>Actor: {decision.actorId}</div>
                  <div>Reason: {decision.reason ?? 'none'}</div>
                  <div>Created: {formatTime(decision.createdAt)}</div>
                </div>
              ))
            ) : (
              <EmptyState title="No decisions" message="This execution has no recorded recovery decisions." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function LineagePanel({
  title,
  summary,
  items,
}: {
  title: string
  summary: string
  items: string[]
}) {
  return (
    <Card className="border-white/10 bg-white/5 text-slate-50">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription className="text-slate-300">{summary}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Badge key={item} variant="outline" className="border-white/15 text-slate-200">
            {item}
          </Badge>
        ))}
      </CardContent>
    </Card>
  )
}

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-black/10 p-5 text-sm text-slate-300">
      <div className="font-medium text-white">{title}</div>
      <p className="mt-2 leading-6">{message}</p>
    </div>
  )
}

function normalizeRole(role: string): FederatedExecutionRole {
  if (role === 'viewer' || role === 'member' || role === 'admin' || role === 'owner') {
    return role
  }
  return 'member'
}

function formatTime(value: number | null | undefined): string {
  if (!value || value <= 0) return 'unknown'
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatInlineList(items: string[]): string {
  if (items.length === 0) return 'none'
  return items.join(', ')
}
