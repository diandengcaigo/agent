# PAAC Control Plane Wiring Trial

更新时间：2026-06-30

> 这份文档把外部 policy / identity / secret / webhook wiring 收束成一条 grouped trial 线。
>
> 它不是外部控制面已经接入的证明，而是把现有本地 boundary、gate 和 evidence 统一成一张试点卡。

## 当前状态

- OpenFGA / OPA 仍是本地 permission boundary 优先。
- SPIRE 仍是本地 identity boundary 优先。
- OpenBao / ESO 仍是本地 secret boundary 优先。
- APISIX / Svix 仍是本地 webhook boundary 优先。

## 试点边界

1. 把 policy、identity、secret、webhook 视为同一组 control-plane 迁移试点。
2. 保持本地边界是默认路径。
3. 试点必须留下 boundary、trial gate 和 evidence 链。

## 试点入口

- [`/api/paac/control-plane-wiring-trial`](/api/paac/control-plane-wiring-trial)
- [`docs/paac-follow-up-program.md`](./paac-follow-up-program.md)
- [`docs/paac-follow-up-watchlist.md`](./paac-follow-up-watchlist.md)

## 结束条件

- 任何一个 control-plane 维度都能单独描述迁移路径。
- 外部控制面不会被误写成当前默认基础设施。
- 真实 wiring 可在这张 grouped trial 上继续展开。

