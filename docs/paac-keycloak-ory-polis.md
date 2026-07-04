# PAAC-134 Keycloak / Ory Polis Boundary

更新时间：2026-06-28

## 目的

把外部 IAM 迁移边界先固定下来，明确当前仓库为什么还没有引入 Keycloak / Ory Polis，以及未来什么时候才应该把认证和授权迁到外部 IAM。

## 当前现实

- 当前仓库已经有本地账号、OAuth / MCP OAuth、mobile auth 和内部 token 边界。
- 当前仓库没有 Keycloak、Ory Polis 或外部统一 IAM 控制面。
- 当前仓库的授权和认证仍然以本地控制面与 SDK/route 边界为主。

## 决策

1. 当前仓库继续不引入 Keycloak / Ory Polis 作为默认 IAM。
2. 外部 IAM 只作为未来统一身份、登录和授权选项，不作为当前完成条件。
3. 只有当本地认证边界和多入口身份治理出现明显瓶颈时，再开始 IAM 迁移。

## 需要 IAM 的场景

- 需要统一用户登录、会话和角色治理。
- 需要多租户、跨产品、跨团队共享统一身份体系。
- 需要把本地 OAuth / token / mobile auth 收束到统一 IdP。

## 不做的事情

- 不把本地 OAuth / token 误写成已经接入外部 IAM。
- 不为了未来 IAM 迁移提前引入不必要的身份控制器。
- 不把文档边界写成已完成迁移。

## 推荐顺序

1. 保持本地认证边界和控制面作为当前默认实现。
2. 如果后续真的要上外部 IAM，再先定义登录、授权、角色映射和回滚边界。
3. 再考虑把外部 IdP 与现有 token / session 入口串起来。

## 关联

- [`docs/paac-keycloak-ory-polis-operator.md`](./paac-keycloak-ory-polis-operator.md)
- [`docs/paac-boundary-lock.md`](./paac-boundary-lock.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
