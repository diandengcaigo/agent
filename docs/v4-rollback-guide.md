# V4 Rollback Guide

> **Purpose:** This guide documents how to roll back from v4.0.0 to the previous v3.x release in the event of critical issues, migration failures, or other blockers encountered after upgrading.

---

## Table of Contents

1. [Overview](#overview)
2. [Rollback Plan Summary](#rollback-plan-summary)
3. [Plugin Uninstall](#plugin-uninstall)
4. [Cloud Tenant Rollback](#cloud-tenant-rollback)
5. [Cost Data Cleanup](#cost-data-cleanup)
6. [Database Migration Rollback](#database-migration-rollback)
7. [Verification](#verification)

---

## Overview

V4 introduces significant architectural changes across Plugin, Cloud, Worker, Policy, Cost, and Collab modules. Rolling back requires careful coordination of:

- Code revert to the last known-good v3.x tag
- Plugin marketplace state restoration
- Cloud multitenant database and schema rollback
- Cost data cleanup (v4 introduces a new cost aggregation model)
- Worker queue reversion

**Estimated downtime for a full rollback:** 2–4 hours depending on data volume.

---

## Rollback Plan Summary

| Step | Action | Responsible Team | Est. Time |
|------|--------|------------------|-----------|
| 1 | Announce rollback freeze | Ops | 5 min |
| 2 | Disable new incoming jobs | Worker team | 5 min |
| 3 | Plugin uninstall (see below) | Plugin team | 15 min |
| 4 | Cloud tenant schema rollback | Cloud team | 30 min |
| 5 | Cost data cleanup | Cost team | 45 min |
| 6 | Database migration revert | DB team | 20 min |
| 7 | Code revert to v3.x tag | DevOps | 10 min |
| 8 | Smoke tests & verification | QA | 30 min |
| 9 | Re-enable traffic | Ops | 5 min |

---

## Plugin Uninstall

V4 adds new plugin lifecycle hooks, marketplace API changes, and updated plugin manifests. To roll back:

### 1. List installed v4-specific plugins

```bash
# CLI
agenthub plugin list --format json

# API
curl -X GET https://api.example.com/v4/plugins/installed
```

### 2. Uninstall v4 plugins

```bash
# Uninstall all plugins that require v4 manifest schema
agenthub plugin uninstall --all-v4 --force

# Or uninstall individually
agenthub plugin uninstall <plugin-id>
```

### 3. Restore v3 plugin marketplace

```bash
# Revert marketplace DB to pre-v4 migration
agenthub db rollback --version 2025_12_01_0000_plugin_marketplace_v3
```

### 4. Verify plugin compatibility

```bash
agenthub plugin verify-compatibility --target-version v3
```

> **Note:** v4 plugins are **not backward-compatible** with v3. Custom plugins developed against the v4 plugin API must be reverted to their v3 versions.

---

## Cloud Tenant Rollback

V4 introduces a new Cloud multitenant architecture with:

- Tenant-isolated schemas (PG schemas per tenant)
- New RLS policies per tenant
- Updated tenant provisioning workflows

### 1. Identify v4 tenant schemas

```sql
-- Connect to the cloud database
SELECT schema_name
FROM information_schema.schemata
WHERE schema_name LIKE 'tenant\_%'
  AND schema_name NOT IN (SELECT schema_name FROM v3_tenant_registry);
```

### 2. Revert tenant provisioning

```bash
# For each tenant provisioned under v4:
agenthub cloud tenant rollback --tenant-id <tenant-id> --target-version v3
```

### 3. Restore v3 RLS policies

```sql
-- Drop v4 RLS policies introduced in migration V4_CLOUD_RLS
DROP POLICY IF EXISTS tenant_isolation_v4 ON tenants;
-- Reapply v3 RLS if previously removed
-- (see backup/tenant_rls_v3.sql)
```

### 4. Revert tenant routing

Update your reverse proxy / API gateway to route tenants back to the v3 service endpoints instead of the v4 endpoints.

---

## Cost Data Cleanup

V4 introduces a new cost aggregation and billing model. The old v3 cost tables are renamed/restructured during upgrade.

### 1. Identify v4 cost tables

```sql
-- V4 cost tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'cost'
  AND table_name LIKE '%v4%';
```

### 2. Drop v4 cost aggregates

```sql
-- Drop v4 materialized views and aggregation tables
DROP MATERIALIZED VIEW IF EXISTS cost.v4_daily_aggregates;
DROP MATERIALIZED VIEW IF EXISTS cost.v4_monthly_aggregates;
DROP TABLE IF EXISTS cost.v4_cost_events CASCADE;
```

### 3. Restore v3 cost tables

```sql
-- Rename v3 tables back (they were renamed during migration)
ALTER TABLE cost.cost_entries_v3 RENAME TO cost_entries;
ALTER TABLE cost.billing_records_v3 RENAME TO billing_records;
```

### 4. Rebuild v3 cost indices

```sql
CREATE INDEX idx_cost_entries_tenant ON cost.cost_entries(tenant_id);
CREATE INDEX idx_cost_entries_date ON cost.cost_entries(recorded_at);
```

### 5. Clear v4 cost job queue

```bash
# Clear any pending cost aggregation jobs
agenthub queue clear --queue cost-aggregation-v4
```

---

## Database Migration Rollback

### 1. List applied v4 migrations

```bash
agenthub db migrations --list
```

### 2. Rollback each v4 migration in reverse order

```bash
agenthub db rollback --version 2025_12_15_0000_v4_initial
agenthub db rollback --version 2025_12_10_0000_v4_plugin_marketplace
agenthub db rollback --version 2025_12_05_0000_v4_cost_model
```

### 3. Verify migration state

```bash
agenthub db migrations --status
# Expected: all v4 migrations shown as "reverted"
```

---

## Verification

After completing all rollback steps:

1. **Plugin health:** `agenthub plugin health --check-all`
2. **Cloud tenant access:** Log in as a tenant and verify data access
3. **Cost reports:** Run a cost report and validate against pre-v4 snapshots
4. **Worker queue:** `agenthub queue stats` — verify no v4-specific queues exist
5. **End-to-end test:** Run the v3 E2E test suite
6. **Monitor:** Watch error rates, latency, and resource usage for 30 minutes post-rollback

### Rollback success criteria

- [ ] All v4 plugins uninstalled or reverted to v3 equivalents
- [ ] Cloud tenants can access their data with v3 RLS policies
- [ ] Cost data is queryable via v3 tables and shows pre-v4 values
- [ ] All database migrations successfully reverted
- [ ] E2E test suite passes
- [ ] Error rate returns to pre-v4 baseline

---

## Appendix

### Key v3 tags for rollback

| Tag | Description |
|-----|-------------|
| `v3.0.0` | Latest stable v3 release |
| `v3.0.0-beta.2` | Last v3 beta |
| `maintenance/v3.0.x` | V3 maintenance branch |

### Commands cheat sheet

```bash
# Full rollback one-liner (dry-run)
agenthub rollback --to v3.0.0 --dry-run

# Actual rollback
agenthub rollback --to v3.0.0 --confirm
```
