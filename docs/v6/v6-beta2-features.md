# V6 Beta.2 Features — Governance, GitOps, FinOps & Marketplace

## Overview

Beta.2 activates four additional feature groups on top of the Beta.1 foundation:

- **Governance 2.0** — Permissions, policies, and audit export
- **GitOps Delivery** — Helm/K8s deployment automation
- **FinOps 3.0** — Cost attribution, budgets, and alerting
- **Marketplace 3.0** — Plugin certification and compatibility checks

For the current GA-facing packaging and release criteria, see
[`docs/v6/v6-customer-ready-pack.md`](./v6-customer-ready-pack.md).

## Governance 2.0

| Feature | Description |
|---------|-------------|
| Permission System | Role-based access control (RBAC) with granular resource policies |
| Policy Engine | Declarative policy definitions (allow/deny/audit) |
| Audit Export | Structured audit log streaming to S3, Elasticsearch, or stdout |
| Compliance | Built-in policy templates for SOC2, HIPAA, GDPR |

## GitOps Delivery

| Feature | Description |
|---------|-------------|
| Helm Chart Sync | Auto-sync agent configurations from Helm releases |
| K8s Deployment | Deploy agents as sidecars, jobs, or services |
| Drift Detection | Detect and report config drift between desired and actual state |
| Rollback | One-command rollback to previous deployment revision |

## FinOps 3.0

| Feature | Description |
|---------|-------------|
| Cost Attribution | Tag-based cost breakdown per agent, workflow, and team |
| Budget Management | Threshold-based budgets with soft/hard caps |
| Alerting | Slack, email, and webhook notifications on budget breach |
| Usage Dashboard | Real-time cost and usage visualization |

## Marketplace 3.0

| Feature | Description |
|---------|-------------|
| Plugin Certification | Automated validation and signing of community plugins |
| Compatibility Matrix | Version compatibility checks across agent, runtime, and plugin |
| Dependency Resolution | Automatic install of plugin dependencies |
| Private Registry | Host and distribute internal plugins behind auth |

## Dependencies

- Beta.2 requires all Beta.1 features (replayCausality, workflow3) to be enabled
- GitOps Delivery requires a running Kubernetes cluster with Helm 3+
