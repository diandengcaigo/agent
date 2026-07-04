# PAAC-135 OpenBao / ESO Gate

更新时间：2026-06-28

## 目的

把 `PAAC-135` 的动态 secret 平台诉求收束成一张门禁页，明确当前仓库还没有 OpenBao / ESO，也不应把本地 secret 边界写成平台化完成。

## 当前状态

- 本地 API key / OAuth / webhook secret 边界已存在。
- OpenBao 控制器未接入。
- ESO 相关依赖未接入。
- 动态 secret 平台迁移尚未开始。
- `/api/paac/openbao-eso-gate` 已存在，可以直接返回 gate JSON。
- `/management/paac` 已有 OpenBao / ESO gate 面板。

## 门禁检查

| 检查 | 通过条件 | 当前口径 |
|---|---|---|
| Local secret boundary | 本地 secret 边界可复核 | `pass` |
| API key / OAuth secret | 配置项可复核 | `pass` |
| Webhook secret | webhook secret 可复核 | `pass` |
| Secret platform controller | OpenBao / ESO 存在 | `warn` |
| Rotation plan | 迁移计划已文档化 | `warn` |

## 执行顺序

1. 先确认当前仓库仍以本地 secret 边界为主。
2. 再查看 [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md) 和 [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md)。
3. 如果未来要上动态 secret，再补 controller / rotation / rollout。

## 记录规则

- `pass` 只表示本地 secret 边界可复核。
- `warn` 只表示 OpenBao / ESO 还没进入当前交付形态。

## 验收模板

- [x] `docs/paac-openbao-eso.md` 已写清边界和非目标。
- [x] `docs/paac-openbao-eso-operator.md` 已写成现场操作手册。
- [x] `docs/paac-openbao-eso-gate.md` 可作为操作手册。
- [x] `/api/paac/openbao-eso-gate` 可返回 gate JSON。
- [x] `/management/paac` 或推进首页不会把动态 secret 平台误写成当前完成项。

## 关联

- [`docs/paac-openbao-eso.md`](./paac-openbao-eso.md)
- [`docs/paac-openbao-eso-operator.md`](./paac-openbao-eso-operator.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
