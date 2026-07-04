# PAAC RACI Baseline

更新时间：2026-06-28

> 这份基线对应 PAAC V6.0 / V6.1 文档中的 Ownership、RACI 与代码所有权要求。
>
> 当前仓库先落功能性责任域，后续如果引入真实 GitHub team / user 归属，再替换为正式组织名。

## Responsibility Map

| 域 | Accountable | Responsible | 说明 |
|---|---|---|---|
| Project / Task / Event / Approval | Core Runtime | Core Runtime | PAAC 核心闭环与管理面联动 |
| Acceptance / Evidence | Platform SRE | Platform SRE | 企业验收、证据包、自动检查 |
| Handover / Runbook | Implementation | SRE | 交付、支持、恢复、升级文档 |
| Runtime / Provider Catalog | Platform Runtime | Platform Runtime | runtime 目录、适配器、conformance |
| Security / Policy / Isolation | Platform Security | Platform Security | 认证、授权、隔离、供应链 |
| Docs / Roadmap / Gap Registry | Core Runtime | Core Runtime | 计划、登记册、里程碑同步 |

## Current Baseline

- `docs/paac-gap-registry.md` 记录当前缺口与执行顺序。
- `docs/AgentHub-v2.1-roadmap.md` 作为统一路标。
- `src/app/management/page.tsx` 提供项目操作入口。
- `src/server/paac-enterprise-acceptance.ts` 提供企业验收与治理检查。

## Next Hardening Step

将 `.github/CODEOWNERS` 从功能性别名替换为真实组织所有者，并把 `Acceptance`、`Runbook`、`Runtime` 三条线拆到明确的 team 级责任。

