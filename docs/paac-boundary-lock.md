# PAAC Boundary Lock

更新时间：2026-06-28

## 目的

明确 PAAC 当前阶段承诺什么、不承诺什么，避免后续把文档目标误当成当前发布目标。

控制台见 [`src/app/management/paac/page.tsx`](../src/app/management/paac/page.tsx)。

## 当前承诺

- PAAC 项目核心域必须可运行、可验收、可回滚。
- 企业验收和交付 dossier 必须可执行。
- 备份 / 恢复 / 支持包 / 冻结基线必须可查证。
- runtime provider catalog 必须存在，并作为后续扩展入口。

## 当前不承诺

- 不在当前仓库内引入完整 PostgreSQL/CloudNativePG 栈。
- 不在当前仓库内引入 Keycloak / OpenFGA / OpenBao / SPIRE / APISIX / Argo 全栈。
- 不在当前仓库内把所有 runtime provider 一次性铺完。
- 不把架构文档的扩写当成完成条件。

## 可接受的推进方式

1. 先做真实实现入口。
2. 再补验收和证据。
3. 再补 docs / runbook / support pack。
4. 最后再冻结为 baseline。

## 收口规则

- 新增能力必须能映射到 gap registry 或 runtime PR 目录。
- 新增能力必须附带验证命令或 evidence 文档。
- 冻结后默认只接受正式 PR、ADR、runbook、evidence 的增量。

## 与当前 gap 的关系

- `PAAC-GAP-001` 对应差异总账。
- `PAAC-GAP-002` 对应 boundary lock。
- `PAAC-GAP-003` 起进入责任域和企业验收闭环。
