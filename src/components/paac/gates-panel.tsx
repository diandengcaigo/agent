'use client'

import Link from 'next/link'

import { Panel, StatBlock, EmptyState, GateCheckRow } from '@/components/paac/page-helpers'
import type {
  HelmChartGateSummary,
  HelmChartDeploySummary,
  CloudNativePGValkeyGateSummary,
  CloudNativePGValkeySummary,
  KeycloakOryPolisGateSummary,
  KeycloakOryPolisSummary,
  OpenBaoEsoGateSummary,
  OpenBaoEsoSummary,
  OpenFgaOpaGateSummary,
  OpenFgaOpaSummary,
  SpireGateSummary,
  SpireSummary,
  ApisixSvixGateSummary,
  ApisixSvixSummary,
  AuditTraceCostSummary,
  GitOpsRolloutsGateSummary,
  GitOpsRolloutsSummary,
} from '@/components/paac/types'

export interface GatesPanelProps {
  helmChartGateSummary: HelmChartGateSummary | null
  helmChartDeploySummary: HelmChartDeploySummary | null
  cloudNativePGValkeySummary: CloudNativePGValkeySummary | null
  cloudNativePGValkeyGateSummary: CloudNativePGValkeyGateSummary | null
  keycloakOryPolisSummary: KeycloakOryPolisSummary | null
  keycloakOryPolisGateSummary: KeycloakOryPolisGateSummary | null
  openBaoEsoSummary: OpenBaoEsoSummary | null
  openBaoEsoGateSummary: OpenBaoEsoGateSummary | null
  openFgaOpaSummary: OpenFgaOpaSummary | null
  openFgaOpaGateSummary: OpenFgaOpaGateSummary | null
  spireSummary: SpireSummary | null
  spireGateSummary: SpireGateSummary | null
  apisixSvixSummary: ApisixSvixSummary | null
  apisixSvixGateSummary: ApisixSvixGateSummary | null
  auditTraceCostSummary: AuditTraceCostSummary | null
  gitOpsRolloutsSummary: GitOpsRolloutsSummary | null
  gitOpsRolloutsGateSummary: GitOpsRolloutsGateSummary | null
}

export default function GatesPanel(props: GatesPanelProps) {
  const {
    helmChartGateSummary,
    helmChartDeploySummary,
    cloudNativePGValkeySummary,
    cloudNativePGValkeyGateSummary,
    keycloakOryPolisSummary,
    keycloakOryPolisGateSummary,
    openBaoEsoSummary,
    openBaoEsoGateSummary,
    openFgaOpaSummary,
    openFgaOpaGateSummary,
    spireSummary,
    spireGateSummary,
    apisixSvixSummary,
    apisixSvixGateSummary,
    auditTraceCostSummary,
    gitOpsRolloutsSummary,
    gitOpsRolloutsGateSummary,
  } = props

  return (
    <section className="space-y-3 rounded-lg border bg-card p-4">
      <div className="flex items-start gap-2">
        <div className="mt-0.5">
          <svg className="size-4 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
            <polyline points="10 17 15 12 10 7" />
            <line x1="15" x2="3" y1="12" y2="12" />
          </svg>
        </div>
        <div>
          <h2 className="text-base font-semibold">Infrastructure gate panels</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Helm, data-layer, identity, secret, policy, workload identity, webhook, audit, and rollout gates.
          </p>
        </div>
      </div>

      <div className="grid gap-3 rounded-2xl border bg-background p-4">

        {/* ===== Helm Chart Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Helm chart gate</div>
            <div className="mt-2 grid gap-2">
              {helmChartGateSummary?.checks.length ? (
                helmChartGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 Helm chart gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Chart scaffold</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Chart scaffold"
                value={helmChartGateSummary?.chartScaffoldReady ? 1 : 0}
                sublabel={helmChartGateSummary?.chartScaffoldReady ? 'present' : 'missing'}
              />
              <StatBlock
                label="Template scaffold"
                value={helmChartGateSummary?.templateScaffoldReady ? 1 : 0}
                sublabel={helmChartGateSummary?.templateScaffoldReady ? 'present' : 'missing'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-helm-chart.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open chart boundary
              </Link>
              <Link
                href="/api/paac/helm-chart-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open chart JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== Helm Chart Deploy ===== */}
        <div className="rounded-xl border bg-background p-3">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Deploy readiness</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <StatBlock
              label="Release flow"
              value={helmChartDeploySummary?.releaseFlowReady ? 1 : 0}
              sublabel={helmChartDeploySummary?.releaseFlowReady ? 'docs present' : 'docs incomplete'}
            />
            <StatBlock
              label="Deploy path"
              value={helmChartDeploySummary?.deployPathReady ? 1 : 0}
              sublabel={helmChartDeploySummary?.deployPathReady ? 'wired' : 'pending'}
            />
          </div>
          <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            {helmChartDeploySummary?.current ?? 'Helm deploy summary unavailable'}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/helm-chart-deploy"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open deploy JSON
            </Link>
            <Link
              href="/docs/paac-helm-chart-operator.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open deploy guide
            </Link>
          </div>
        </div>

        {/* ===== CloudNativePG / Valkey ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">CloudNativePG / Valkey summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="SQLite first"
                value={cloudNativePGValkeySummary?.sqliteFirst ? 1 : 0}
                sublabel={cloudNativePGValkeySummary?.sqliteFirst ? 'current default' : 'not detected'}
              />
              <StatBlock
                label="Cluster plan"
                value={cloudNativePGValkeySummary?.clusterHaPlanDefined ? 1 : 0}
                sublabel={cloudNativePGValkeySummary?.clusterHaPlanDefined ? 'documented' : 'missing'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {cloudNativePGValkeySummary?.current ?? 'CloudNativePG / Valkey summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/cloudnativepg-valkey-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open cluster summary
              </Link>
              <Link
                href="/docs/paac-cloudnativepg-valkey.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open cluster boundary
              </Link>
            </div>
          </div>
        </div>

        {/* ===== CloudNativePG / Valkey Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">CloudNativePG / Valkey gate</div>
            <div className="mt-2 grid gap-2">
              {cloudNativePGValkeyGateSummary?.checks.length ? (
                cloudNativePGValkeyGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 CloudNativePG / Valkey gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Cluster HA stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="SQLite first"
                value={cloudNativePGValkeyGateSummary?.sqliteFirst ? 1 : 0}
                sublabel={cloudNativePGValkeyGateSummary?.sqliteFirst ? 'current default' : 'not detected'}
              />
              <StatBlock
                label="HA plan"
                value={cloudNativePGValkeyGateSummary?.clusterHaPlanDefined ? 1 : 0}
                sublabel={cloudNativePGValkeyGateSummary?.clusterHaPlanDefined ? 'documented' : 'missing'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-cloudnativepg-valkey.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open data-layer boundary
              </Link>
              <Link
                href="/api/paac/cloudnativepg-valkey-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open cluster JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== Keycloak / Ory Polis ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Keycloak / Ory Polis summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local auth"
                value={keycloakOryPolisSummary?.localAuthBoundaryPresent ? 1 : 0}
                sublabel={keycloakOryPolisSummary?.localAuthBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="External IAM"
                value={keycloakOryPolisSummary?.externalIamPresent ? 1 : 0}
                sublabel={keycloakOryPolisSummary?.externalIamPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {keycloakOryPolisSummary?.current ?? 'Keycloak / Ory Polis summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/keycloak-ory-polis-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open IAM summary
              </Link>
              <Link
                href="/docs/paac-keycloak-ory-polis.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open IAM boundary
              </Link>
            </div>
          </div>
        </div>

        {/* ===== Keycloak / Ory Polis Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Keycloak / Ory Polis gate</div>
            <div className="mt-2 grid gap-2">
              {keycloakOryPolisGateSummary?.checks.length ? (
                keycloakOryPolisGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 Keycloak / Ory Polis gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Identity stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local auth"
                value={keycloakOryPolisGateSummary?.localAuthBoundaryPresent ? 1 : 0}
                sublabel={keycloakOryPolisGateSummary?.localAuthBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="External IAM"
                value={keycloakOryPolisGateSummary?.externalIamPresent ? 1 : 0}
                sublabel={keycloakOryPolisGateSummary?.externalIamPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-keycloak-ory-polis.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open identity boundary
              </Link>
              <Link
                href="/api/paac/keycloak-ory-polis-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open identity JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== OpenBao / ESO ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenBao / ESO summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local secrets"
                value={openBaoEsoSummary?.localSecretBoundaryPresent ? 1 : 0}
                sublabel={openBaoEsoSummary?.localSecretBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="External platform"
                value={openBaoEsoSummary?.externalSecretPlatformPresent ? 1 : 0}
                sublabel={openBaoEsoSummary?.externalSecretPlatformPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {openBaoEsoSummary?.current ?? 'OpenBao / ESO summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/openbao-eso-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open secret summary
              </Link>
              <Link
                href="/docs/paac-openbao-eso.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open secret boundary
              </Link>
            </div>
          </div>
        </div>

        {/* ===== OpenBao / ESO Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenBao / ESO gate</div>
            <div className="mt-2 grid gap-2">
              {openBaoEsoGateSummary?.checks.length ? (
                openBaoEsoGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 OpenBao / ESO gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Secret stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local secret"
                value={openBaoEsoGateSummary?.localSecretBoundaryPresent ? 1 : 0}
                sublabel={openBaoEsoGateSummary?.localSecretBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="External platform"
                value={openBaoEsoGateSummary?.externalSecretPlatformPresent ? 1 : 0}
                sublabel={openBaoEsoGateSummary?.externalSecretPlatformPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-openbao-eso.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open secret boundary
              </Link>
              <Link
                href="/api/paac/openbao-eso-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open secret JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== OpenFGA / OPA ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenFGA / OPA summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local boundary"
                value={openFgaOpaSummary?.localPermissionBoundaryPresent ? 1 : 0}
                sublabel={openFgaOpaSummary?.localPermissionBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="Policy plan"
                value={openFgaOpaSummary?.policyPlanReady ? 1 : 0}
                sublabel={openFgaOpaSummary?.policyPlanReady ? 'ready' : 'pending'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {openFgaOpaSummary?.current ?? 'OpenFGA / OPA summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/openfga-opa-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open policy summary
              </Link>
              <Link
                href="/docs/paac-openfga-opa.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open policy boundary
              </Link>
            </div>
          </div>
        </div>

        {/* ===== OpenFGA / OPA Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">OpenFGA / OPA gate</div>
            <div className="mt-2 grid gap-2">
              {openFgaOpaGateSummary?.checks.length ? (
                openFgaOpaGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 OpenFGA / OPA gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Policy stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local boundary"
                value={openFgaOpaGateSummary?.localPermissionBoundaryPresent ? 1 : 0}
                sublabel={openFgaOpaGateSummary?.localPermissionBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="External policy"
                value={openFgaOpaGateSummary?.externalPolicyEnginePresent ? 1 : 0}
                sublabel={openFgaOpaGateSummary?.externalPolicyEnginePresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-openfga-opa.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open policy boundary
              </Link>
              <Link
                href="/api/paac/openfga-opa-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open policy JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== SPIRE ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SPIRE summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local identity"
                value={spireSummary?.localIdentityBoundaryPresent ? 1 : 0}
                sublabel={spireSummary?.localIdentityBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="Workload plan"
                value={spireSummary?.workloadIdentityPlanReady ? 1 : 0}
                sublabel={spireSummary?.workloadIdentityPlanReady ? 'ready' : 'pending'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {spireSummary?.current ?? 'SPIRE summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/spire-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open workload identity summary
              </Link>
              <Link
                href="/docs/paac-spire.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open workload identity boundary
              </Link>
            </div>
          </div>
        </div>

        {/* ===== SPIRE Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">SPIRE gate</div>
            <div className="mt-2 grid gap-2">
              {spireGateSummary?.checks.length ? (
                spireGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 SPIRE gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Workload identity stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Local identity"
                value={spireGateSummary?.localIdentityBoundaryPresent ? 1 : 0}
                sublabel={spireGateSummary?.localIdentityBoundaryPresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="SPIRE runtime"
                value={spireGateSummary?.workloadIdentityControllerPresent ? 1 : 0}
                sublabel={spireGateSummary?.workloadIdentityControllerPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-spire.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open workload boundary
              </Link>
              <Link
                href="/api/paac/spire-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open workload JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== APISIX / Svix + Gate ===== */}
        <div className="grid gap-3 xl:grid-cols-3">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">APISIX / Svix summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Gateway plan"
                value={apisixSvixSummary?.gatewayPlanReady ? 1 : 0}
                sublabel={apisixSvixSummary?.gatewayPlanReady ? 'ready' : 'future plan only'}
              />
              <StatBlock
                label="Webhook route"
                value={apisixSvixSummary?.webhookRoutePresent ? 1 : 0}
                sublabel={apisixSvixSummary?.webhookRoutePresent ? 'present' : 'missing'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
              {apisixSvixSummary?.current ?? 'APISIX / Svix summary unavailable'}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/api/paac/apisix-svix-summary"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open summary JSON
              </Link>
              <Link
                href="/docs/paac-apisix-svix.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open webhook boundary
              </Link>
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">APISIX / Svix gate</div>
            <div className="mt-2 grid gap-2">
              {apisixSvixGateSummary?.checks.length ? (
                apisixSvixGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 APISIX / Svix gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Webhook stance</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Webhook route"
                value={apisixSvixGateSummary?.webhookRoutePresent ? 1 : 0}
                sublabel={apisixSvixGateSummary?.webhookRoutePresent ? 'present' : 'missing'}
              />
              <StatBlock
                label="Gateway wiring"
                value={apisixSvixGateSummary?.gatewayWiringPresent ? 1 : 0}
                sublabel={apisixSvixGateSummary?.gatewayWiringPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/docs/paac-apisix-svix.md"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open webhook boundary
              </Link>
              <Link
                href="/api/paac/apisix-svix-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open webhook JSON
              </Link>
            </div>
          </div>
        </div>

        {/* ===== Audit / Trace / Cost Gate ===== */}
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Audit / trace / cost gate</div>
            <div className="mt-2 grid gap-2">
              {auditTraceCostSummary?.checks.length ? (
                auditTraceCostSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
              ) : (
                <EmptyState>暂无 audit / trace / cost gate 数据。</EmptyState>
              )}
            </div>
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Trace cost estimate</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="Estimated micros"
                value={auditTraceCostSummary?.estimatedTraceCostMicros ?? 0}
                sublabel="derived from all-time usage"
              />
              <div className="rounded-xl border bg-card px-3 py-2.5">
                <div className="text-[11px] text-muted-foreground">Estimated dollars</div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  ${(auditTraceCostSummary?.estimatedTraceCostDollars ?? 0).toFixed(6)}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">approx. local trace cost</div>
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link
                href="/audit"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open audit view
              </Link>
              <Link
                href="/api/paac/audit-trace-cost-gate"
                className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
              >
                Open gate JSON
              </Link>
            </div>
          </div>
        </div>
        <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
          这里的成本只是本地 usage 估算，不是供应商账单；audit 视图和 gate JSON 负责把 trace 侧的证据链固定住。
        </div>

        {/* ===== GitOps / Argo Rollouts ===== */}
        <div className="grid gap-3 rounded-2xl border bg-background p-4">
          <div className="grid gap-2 sm:grid-cols-5">
            <StatBlock
              label="Plan"
              value={gitOpsRolloutsSummary?.gitOpsPlanReady ? 1 : 0}
              sublabel={gitOpsRolloutsSummary?.gitOpsPlanReady ? 'ready' : 'future plan only'}
            />
            <StatBlock
              label="Signals"
              value={gitOpsRolloutsGateSummary?.totalSignals ?? 0}
              sublabel="total gate signals"
            />
            <StatBlock
              label="Pass"
              value={gitOpsRolloutsGateSummary?.passedSignals ?? 0}
              sublabel="passed"
            />
            <StatBlock
              label="Warn"
              value={(gitOpsRolloutsGateSummary?.totalSignals ?? 0) - (gitOpsRolloutsGateSummary?.passedSignals ?? 0) - (gitOpsRolloutsGateSummary?.failedSignals ?? 0)}
              sublabel="warnings"
            />
            <StatBlock
              label="Fail"
              value={gitOpsRolloutsGateSummary?.failedSignals ?? 0}
              sublabel="failed"
            />
          </div>
          <div className="grid gap-2">
            {gitOpsRolloutsGateSummary?.checks.length ? (
              gitOpsRolloutsGateSummary.checks.map((check) => <GateCheckRow key={check.id} check={check} />)
            ) : (
              <EmptyState>暂无 GitOps / Argo Rollouts gate 数据。</EmptyState>
            )}
          </div>
          <div className="rounded-xl border bg-card p-3">
            <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Rollout summary</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <StatBlock
                label="GitOps plan"
                value={gitOpsRolloutsSummary?.gitOpsPlanReady ? 1 : 0}
                sublabel={gitOpsRolloutsSummary?.gitOpsPlanReady ? 'ready' : 'future plan only'}
              />
              <StatBlock
                label="Controller"
                value={gitOpsRolloutsSummary?.gitOpsControllerPresent ? 1 : 0}
                sublabel={gitOpsRolloutsSummary?.gitOpsControllerPresent ? 'detected' : 'not detected'}
              />
            </div>
            <div className="mt-3 rounded-lg border bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
              {gitOpsRolloutsSummary?.current ?? 'GitOps / Argo Rollouts summary unavailable'}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Current stance</div>
              <div className="mt-2 text-sm font-medium">
                {gitOpsRolloutsGateSummary?.gitOpsControllerPresent ? 'Controller detected' : 'Controller not detected'}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {gitOpsRolloutsGateSummary?.rolloutResourcePresent ? 'Rollout resource detected' : 'Rollout resource not detected'}
              </div>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Release baseline</div>
              <div className="mt-2 text-sm font-medium">
                {gitOpsRolloutsGateSummary?.localReleaseBaselinePresent ? 'Local release baseline present' : 'Local release baseline missing'}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {gitOpsRolloutsGateSummary?.freezeBaselinePresent ? 'Freeze baseline present' : 'Freeze baseline missing'}
                {' · '}
                {gitOpsRolloutsGateSummary?.releaseNoteTemplatePresent ? 'Release note template present' : 'Release note template missing'}
              </div>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Link
              href="/api/paac/gitops-rollouts-summary"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open rollout summary
            </Link>
            <Link
              href="/docs/paac-gitops-rollouts.md"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open rollout boundary
            </Link>
            <Link
              href="/api/paac/gitops-rollouts-gate"
              className="inline-flex items-center justify-center rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              Open rollout JSON
            </Link>
          </div>
          <div className="rounded-xl border bg-card px-3 py-2 text-xs leading-5 text-muted-foreground">
            这里明确显示 GitOps 仍是待引入能力，当前可复核的仍是本地 release gate、freeze baseline 和 release note 模板。
          </div>
        </div>

      </div>
    </section>
  )
}
