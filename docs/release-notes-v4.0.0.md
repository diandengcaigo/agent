# v4.0.0 GA Release Notes

> **Release Date:** 2026-07-08
> **Previous Release:** v4.0.0-rc.1 (Release Candidate)
> **Scope:** Production-ready General Availability release

---

## 🎉 What's New in v4.0.0

V4.0.0 marks the General Availability (GA) release of the next-generation AgentHub platform. This release represents a major architectural upgrade across all six core modules, validated through six successful Proof-of-Concept (POC) engagements.

### 6 POCs Completed

All six POC tracks have been completed and signed off:

| POC | Module | Description | Status |
|-----|--------|-------------|--------|
| POC-1 | **Plugin Marketplace** | Plugin lifecycle management, marketplace API, manifest v2 | ✅ Complete |
| POC-2 | **Cloud Multitenant** | Tenant-isolated schemas, RLS policies, tenant provisioning | ✅ Complete |
| POC-3 | **Distributed Worker** | BullMQ-based queue, horizontal scaling, worker pools | ✅ Complete |
| POC-4 | **Policy Engine** | Declarative policies, RBAC/ABAC extensions, policy-as-code | ✅ Complete |
| POC-5 | **Cost & Collab** | Multi-tenant cost aggregation, shared resource billing | ✅ Complete |
| POC-6 | **Org RLS & OIDC** | Organization-level RLS, OIDC SSO integration | ✅ Complete |

---

## 🏗️ Architecture Upgrades

### Plugin Module

- **Plugin Manifest v2:** New manifest format supporting lifecycle hooks (install, activate, deactivate, uninstall)
- **Marketplace API:** RESTful marketplace with versioning, categories, and dependency resolution
- **Plugin Sandbox:** Secure execution sandbox for third-party plugins
- **Plugin Metrics:** Usage tracking, health checks, and performance monitoring per plugin

### Cloud Module

- **Multitenant Architecture:** Dedicated PG schemas per tenant with automated provisioning
- **Tenant Routing:** Automatic tenant-aware request routing via API gateway
- **Tenant Isolation:** Row-Level Security (RLS) policies enforced at database level
- **Tenant Migration Tooling:** `agenthub cloud tenant migrate` CLI for batch operations
- **Resource Quotas:** Per-tenant compute, storage, and API rate limits

### Worker Module

- **Distributed Queue:** BullMQ-based job queue with Redis backend
- **Worker Pools:** Configurable worker pools with auto-scaling support
- **Job Prioritization:** Priority queues, delayed jobs, and scheduled jobs
- **Job Lifecycle:** Retry policies, dead-letter queues, job progress tracking
- **Health Checks:** Worker liveness, queue depth alerts, stalled job detection

### Policy Module

- **Declarative Policies:** YAML-based policy definitions evaluated at runtime
- **RBAC/ABAC Hybrid:** Role-based access control with attribute-based policy extensions
- **Policy-as-Code:** Version-controlled policies with CI/CD validation
- **Policy Audit Log:** Complete audit trail for policy evaluation decisions
- **OIDC Integration:** External identity provider support via OpenID Connect

### Cost Module

- **New Cost Model:** Usage-based cost aggregation per tenant per resource type
- **Cost Events:** Stream-based cost event processing with exactly-once semantics
- **Billing Aggregations:** Daily and monthly materialized views for reporting
- **Cost Allocation:** Shared resource cost distribution across tenants
- **Budget Alerts:** Configurable budget thresholds with webhook notifications

### Collab Module

- **Collaboration Spaces:** Tenant-aware workspaces for shared agent sessions
- **Resource Sharing:** Cross-tenant resource sharing with approval workflows
- **Org-Level Governance:** Organization-wide policies for collaboration
- **Activity Feed:** Real-time activity tracking across collaboration spaces

---

## 📋 Migration Guide

### Upgrading from v3.x to v4.0.0

#### Prerequisites

- **Backup:** Full database backup before starting migration
- **Downtime:** Plan for 1–2 hours of maintenance window
- **Tools:** `agenthub` CLI v4 or later, `node >= 18`, `pnpm >= 8`
- **Dependencies:** Redis 7+ (for Worker queue), PostgreSQL 15+

#### Step 1: Database Migration

```bash
# Backup existing database
pg_dump -Fc -f agenthub_v3_backup.dump agenthub

# Run v4 migrations
agenthub db migrate

# Verify migration
agenthub db migrations --status
```

#### Step 2: Plugin Migration

```bash
# Upgrade plugin manifests to v2
agenthub plugin migrate-manifests --from-v1 --to-v2

# Rebuild plugin index
agenthub plugin rebuild-index

# Verify plugin compatibility
agenthub plugin verify-compatibility
```

#### Step 3: Worker Queue Migration

```bash
# Migrate existing jobs to new BullMQ queues
agenthub queue migrate --from v3 --to v4

# Verify queue health
agenthub queue health
```

#### Step 4: Cost Data Migration

```bash
# Migrate cost data to new model
agenthub cost migrate --source v3 --target v4

# Verify cost data integrity
agenthub cost verify --against v3-snapshot
```

#### Step 5: Configuration Updates

Update your configuration files to include v4-specific settings:

```yaml
# config.yaml — v4 additions
cloud:
  multitenant: true
  default_tenant_pool: 10

worker:
  backend: bullmq
  redis_url: redis://localhost:6379
  pools:
    default:
      concurrency: 4

plugin:
  marketplace_url: https://marketplace.example.com/v2

cost:
  model: v4
  aggregation_interval: 3600 # seconds
```

#### Step 6: Rollout

```bash
# Deploy new services
agenthub deploy --version v4.0.0

# Run smoke tests
agenthub smoke-test

# Enable traffic gradually
agenthub traffic enable --percentage 10
agenthub traffic enable --percentage 50
agenthub traffic enable --percentage 100
```

#### Rollback

If issues arise during migration, refer to the **[V4 Rollback Guide](./v4-rollback-guide.md)** for detailed rollback instructions.

---

## ⚠️ Known Limitations

### 1. Plugin Backward Compatibility

- **Limitation:** v4 plugins are **not compatible** with v3 AgentHub instances. Plugin manifests v1 → v2 migration is one-way.
- **Workaround:** Uninstall v4 plugins before rollback to v3.
- **Timeline:** v3 compatibility shim planned for v4.1.0.

### 2. Worker Queue State

- **Limitation:** In-flight jobs are **not migrated** during queue migration. Only queued (pending) jobs are transferred.
- **Workaround:** Allow in-flight jobs to complete before upgrading, or re-submit failed/stale jobs post-migration.
- **Timeline:** Hot migration support planned for v4.1.0.

### 3. Cost Data History

- **Limitation:** Historical cost data format differs between v3 and v4. Querying cross-version cost data requires a bridge view.
- **Workaround:** Use `cost.v3_v4_bridge` view for cross-version queries during migration period.
- **Timeline:** Unified view will be default in v4.2.0.

### 4. OIDC Provider Specificity

- **Limitation:** Only OIDC providers implementing the standard flow are supported. Custom claims mapping is limited.
- **Workaround:** Use the claims transform hook in policy configuration.
- **Timeline:** Extended provider support planned for v4.1.0.

### 5. Cloud Tenant Schema Migration

- **Limitation:** Tenant schema migration is an **online blocking** operation. Existing connections to a tenant schema are dropped during migration.
- **Workaround:** Schedule tenant migrations during low-traffic windows.
- **Timeline:** Online non-blocking migration planned for v4.2.0.

### 6. No Auto-scaling for Worker Pools

- **Limitation:** Worker pool size must be configured manually. Auto-scaling based on queue depth is not yet implemented.
- **Workaround:** Use external monitoring (e.g., Prometheus alerts) to trigger worker pool resizing.
- **Timeline:** Auto-scaling planned for v4.1.0.

### 7. V4-Collab Cross-Region Latency

- **Limitation:** Collaboration spaces spanning multiple regions may experience higher latency for real-time updates.
- **Workaround:** Deploy collab services in the same region as the majority of collaborators.
- **Timeline:** Multi-region optimization planned for v4.2.0.

---

## 🐛 Bug Fixes (since v4.0.0-rc.1)

- Fixed plugin sandbox memory leak on repeated plugin activate/deactivate cycles
- Fixed OIDC token refresh race condition when multiple workers refresh simultaneously
- Fixed cost event deduplication in high-throughput scenarios
- Fixed tenant schema creation deadlock under concurrent provisioning requests
- Fixed worker queue stalled job detection false positives on slow-running jobs
- Fixed RLS policy evaluation cache invalidation after tenant role changes

---

## 🔮 Deprecations

- **Plugin Manifest v1** is deprecated and will be removed in v4.2.0. All plugins must use Manifest v2.
- **V3 Worker Queue** (direct Redis pub/sub) is deprecated. Migrate to BullMQ using `agenthub queue migrate`.
- **V3 Cost Model** tables (`cost_entries`, `billing_records`) are renamed but still accessible via the `v3_*` views until v4.2.0.

---

## 📦 Artifacts

| Artifact | Location |
|----------|----------|
| Source tag | `v4.0.0` |
| Docker images | `ghcr.io/bitdance/agenthub:v4.0.0` |
| Helm charts | `charts/agenthub-v4.0.0.tgz` |
| CLI binary | `agenthub-v4.0.0-linux-amd64.tar.gz` |
| Documentation | `docs/v4.0.0/` |

---

## 🙏 Acknowledgements

Special thanks to all teams involved:

- **Plugin Team** for the marketplace and sandbox work
- **Cloud Team** for the multitenant architecture
- **Worker Team** for the distributed queue upgrade
- **Policy Team** for the RBAC/ABAC engine
- **Cost Team** for the new billing model
- **Collab Team** for the collaboration infrastructure
- **QA Team** for the extensive testing across all 6 POCs
- **DevOps Team** for rollout planning and infrastructure

---

*For questions or support, contact the AgentHub team or open an issue at https://github.com/bitdance/agenthub/issues*
