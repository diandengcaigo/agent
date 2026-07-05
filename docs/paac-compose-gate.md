# PAAC Local Compose Gate

更新时间：2026-06-28

## 目标

把本地 Docker Compose 部署收束成一套可检查的门禁：

- `Dockerfile` 可构建运行镜像
- `docker-compose.yml` 定义服务、端口、卷和健康检查
- `docker compose config` 可成功渲染
- Docker daemon 可用时可以继续进行镜像构建与启动

## 当前实现

- [`Dockerfile`](../Dockerfile)
- [`docker-compose.yml`](../docker-compose.yml)
- [`docs/runbooks/paac-compose-deploy.md`](./runbooks/paac-compose-deploy.md)
- [`src/server/paac-compose-gate.ts`](../src/server/paac-compose-gate.ts)
- [`src/app/api/paac/compose-gate/route.ts`](../src/app/api/paac/compose-gate/route.ts)
- [`/management/paac`](/management/paac)

## 当前口径

- `docker compose config` 已通过。
- Docker daemon 当前可用。
- Dockerfile 的 build stage 现在走 `pnpm build:server`，避免把桌面版 Electron ABI 预检带进容器镜像构建。
- 这条项现在不仅能看配置，还能继续推进镜像构建复核。

## 最近一次复核

- 复核日期：2026-06-28
- `docker compose config`：通过
- `docker version`：通过，Docker Desktop engine 可用
- `src/server/paac-compose-gate.ts`：返回 `daemonReady=true`、`configReady=true`
- `docker compose build`：通过，已切到 `build:server`，并补齐了构建期 SQLite 幂等修复
- 结论：`PAAC-131` 已完成本地 compose 构建复核，可按完成态收口

## 操作说明

1. 先看 [`docs/runbooks/paac-compose-deploy.md`](./runbooks/paac-compose-deploy.md) 的预检顺序。
2. 再看 `docker compose config` 是否通过。
3. 如果 build 失败，先看是不是桌面版 ABI 预检被带进了容器。
4. 只有 `configReady=true`、`daemonReady=true` 且 `docker compose build` 通过时，才把这条项提升到完成态。

## 验收模板

- [x] `docker compose config` 可通过。
- [x] `docker version` 证明 daemon 可用，或明确显示阻塞原因。
- [x] `docker compose build` 可完成镜像构建。
- [x] `/management/paac` 可看到 compose gate 状态。
- [x] 文档与差异总账同步。
- [x] Docker build stage 使用的是 server build，而不是桌面版 Electron build。

## 关联

- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
- [`docs/paac-diff-ledger.md`](./paac-diff-ledger.md)
- [`docs/paac-control-evidence.md`](./paac-control-evidence.md)
