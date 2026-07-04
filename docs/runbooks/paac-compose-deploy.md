# PAAC Compose Deploy Runbook

更新时间：2026-06-28

## 目的

把本地 Docker Compose 的构建、启动、健康检查和故障回退收成一份可执行手册。

## 适用范围

- 本地开发机上的 AgentHub Docker Compose 部署。
- 需要复核 `Dockerfile`、`docker-compose.yml` 和 healthcheck 的场景。
- 不能把 Docker daemon 不可用的机器当作已完成部署。

## 操作入口

| 动作 | 入口 | 说明 |
|---|---|---|
| Compose 门禁 | [`docs/paac-compose-gate.md`](../paac-compose-gate.md) | 先看门禁是否通过。 |
| 操作手册 | [`/management/paac`](/management/paac) | 看本地 compose gate 的实时状态。 |
| 复核命令 | `docker compose config` / `docker version` | 判断 config 与 daemon 是否可用。 |

## 构建与启动

```powershell
docker compose build
docker compose up -d
```

## 预检顺序

1. 先执行 `docker compose config`。
2. 再执行 `docker version`。
3. 如果 daemon 可用，再执行 `docker compose build`。
4. 构建成功后执行 `docker compose up -d`。
5. 最后访问 [`http://localhost:3000/api/platform`](http://localhost:3000/api/platform)。

## 健康检查

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:3000/api/platform -TimeoutSec 5
```

## 阻塞处理

- 如果 `docker compose config` 失败，先修 `docker-compose.yml` 或 `Dockerfile`。
- 如果 `docker version` 报 `dockerDesktopLinuxEngine` 不可用，说明 daemon 没起来。
- 如果 `docker compose build` 失败，要把镜像构建报错和 `Dockerfile` 改动一起记录。
- 如果 healthcheck 失败，要优先看容器日志和 `api/platform` 返回值。

## 停止

```powershell
docker compose down
```

## 记录模板

| 项 | 结果 | 证据 |
|---|---|---|
| `docker compose config` | `pass / fail` | `________________` |
| `docker version` | `pass / warn / fail` | `________________` |
| `docker compose build` | `pass / fail / blocked` | `________________` |
| `docker compose up -d` | `pass / fail / blocked` | `________________` |
| `GET /api/platform` | `pass / fail` | `________________` |

## 证据

- [`Dockerfile`](../../Dockerfile)
- [`docker-compose.yml`](../../docker-compose.yml)
- [`.dockerignore`](../../.dockerignore)
- [`docs/AgentHub-v2.1-roadmap.md`](../AgentHub-v2.1-roadmap.md)
