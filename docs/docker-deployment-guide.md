# Docker 部署指南 — V3 GA

> **目标:** 使用 Docker Compose 部署 AgentHub V3 生产环境
> **适用版本:** v3.0.0+
> **部署时间预计:** 10-20 分钟

---

## 目录

1. [环境要求](#1-环境要求)
2. [部署架构](#2-部署架构)
3. [快速开始](#3-快速开始)
4. [详细配置](#4-详细配置)
5. [健康检查与监控](#5-健康检查与监控)
6. [日常运维](#6-日常运维)
7. [备份与恢复](#7-备份与恢复)
8. [故障排除](#8-故障排除)

---

## 1. 环境要求

### 1.1 软件要求

| 组件 | 最低版本 | 推荐版本 |
|------|---------|---------|
| Docker | 24.0+ | 27.0+ |
| Docker Compose | v2.20+ | v2.30+ |
| 操作系统 | Linux (x86_64 / arm64) | Ubuntu 22.04+ / Debian 12+ |

> **Windows / macOS**: Docker Desktop 同样支持，但生产部署推荐 Linux 主机。

### 1.2 硬件要求

| 资源 | 最低 | 推荐 |
|------|------|------|
| CPU | 2 核 | 4 核 |
| RAM | 4 GB | 8 GB |
| 磁盘 | 20 GB | 50 GB (SSD) |

### 1.3 网络要求

- **80/443 端口**: 如需公网访问，配置反向代理 (Nginx / Caddy / Traefik)
- **5432 端口**: PostgreSQL 默认端口（内部使用，无需暴露）
- **6379 端口**: Redis 默认端口（内部使用，无需暴露）

### 1.4 检查环境

```bash
# 检查 Docker
docker --version
# 输出示例: Docker version 27.4.0

# 检查 Docker Compose
docker compose version
# 输出示例: Docker Compose version v2.30.0

# 检查 Docker 运行状态
docker info
```

---

## 2. 部署架构

```
                         ┌─────────────┐
                         │   Reverse   │
                         │   Proxy     │
                         │ (Nginx/Caddy)│
                         └──────┬──────┘
                                │ :3000
                    ┌───────────▼───────────┐
                    │      app:3000         │
                    │  AgentHub (Next.js)   │
                    └──┬──────────────┬─────┘
                       │              │
              ┌────────▼──┐   ┌──────▼──────┐
              │ postgres  │   │   redis     │
              │ :5432     │   │  :6379      │
              │ PG 16     │   │  Redis 7    │
              └───────────┘   └─────────────┘
              ┌───────────┐   ┌─────────────┐
              │ pgdata    │   │  redisdata  │
              │ (volume)  │   │  (volume)   │
              └───────────┘   └─────────────┘
```

### 服务说明

| 服务 | 镜像 | 用途 | 端口 |
|------|------|------|------|
| `app` | 自构建 | AgentHub Next.js 应用 | 3000 |
| `postgres` | `postgres:16-alpine` | 主数据库 | 5432 (内部) |
| `redis` | `redis:7-alpine` | 队列/缓存后端 | 6379 (内部) |

---

## 3. 快速开始

### 3.1 克隆仓库

```bash
git clone <repo-url> agenthub
cd agenthub
```

### 3.2 配置环境变量

```bash
# 复制 V3 配置模板
cp .env.example.v3 .env

# 编辑 .env 填入实际值
vim .env
```

**关键配置项:**

```bash
# == 数据库 ==
DB_TYPE=postgres
DATABASE_URL=postgresql://agenthub:***@postgres:5432/agenthub

PG_USER=agenthub
PG_PASSWORD=replace-with-strong-password
PG_DATABASE=agenthub

# == Redis ==
REDIS_URL=redis://redis:6379

# == 认证 (重要) ==
# 生成随机密钥: openssl rand -base64 32
AUTH_SECRET=your-random-32-byte-secret

# GitHub OAuth (可选)
GITHUB_CLIENT_ID=your-github-app-id
GITHUB_CLIENT_SECRET=your-github-app-secret

# == AI Provider (至少设置一个) ==
ANTHROPIC_API_KEY=sk-ant-...
# 或
OPENAI_API_KEY=sk-...
# 或
DEEPSEEK_API_KEY=sk-...
```

### 3.3 启动服务

```bash
# 构建并启动所有服务
docker compose -f docker-compose.v3.yml --env-file .env up -d

# 查看启动日志
docker compose -f docker-compose.v3.yml logs -f

# 等待所有服务健康（约 30-60 秒）
docker compose -f docker-compose.v3.yml ps
```

### 3.4 验证部署

```bash
# 1. 检查服务状态
docker compose -f docker-compose.v3.yml ps

# 期望输出:
#   Name                State          Ports
#   agenthub-app-1      Up (healthy)   0.0.0.0:3000->3000/tcp
#   agenthub-postgres-1 Up (healthy)   5432/tcp
#   agenthub-redis-1    Up (healthy)   6379/tcp

# 2. 健康检查 API
curl -sf http://localhost:3000/api/console/health
# 期望: {"status":"ok"}

# 3. 访问应用
# 浏览器打开: http://localhost:3000
```

---

## 4. 详细配置

### 4.1 完整 .env 配置参考

```bash
# ============================================================================
# AgentHub V3 Production Configuration
# ============================================================================

# -- Database --
DB_TYPE=postgres
DATABASE_URL=postgresql://agenthub:***@postgres:5432/agenthub
PG_USER=agenthub
PG_PASSWORD=agenthub
PG_DATABASE=agenthub
PG_PORT=5432

# -- Redis --
REDIS_URL=redis://redis:6379
REDIS_PORT=6379

# -- Auth --
AUTH_SECRET=change-me-to-a-random-string
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

# -- AI Providers (at least one required) --
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
DEEPSEEK_API_KEY=
ARK_API_KEY=

# -- App --
NODE_ENV=production
PORT=3000
AGENTHUB_DATA_DIR=/data

# -- Orchestrator (optional) --
# ORCHESTRATOR_PROVIDER=anthropic
# ORCHESTRATOR_MODEL_ID=claude-opus-4-7

# -- BullMQ --
BULLMQ_CONCURRENCY=5
```

### 4.2 端口映射

如需修改端口映射，编辑 `docker-compose.v3.yml`:

```yaml
services:
  app:
    ports:
      - "${PORT:-3000}:3000"    # 修改左侧端口号即可
  postgres:
    ports:
      - "${PG_PORT:-5432}:5432"
  redis:
    ports:
      - "${REDIS_PORT:-6379}:6379"
```

### 4.3 配置 HTTPS（反向代理）

推荐使用 Nginx 或 Caddy 作为反向代理:

**Nginx 配置示例:**

```nginx
server {
    listen 443 ssl;
    server_name agenthub.example.com;

    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**Caddy 配置 (自动 HTTPS):**

```
agenthub.example.com {
    reverse_proxy localhost:3000
}
```

---

## 5. 健康检查与监控

### 5.1 内置健康检查

每个服务都配置了 Docker healthcheck:

| 服务 | 检查方式 | 间隔 | 超时 | 重试 |
|------|---------|------|------|------|
| app | `curl /api/console/health` | 30s | 10s | 3 |
| postgres | `pg_isready` | 10s | 5s | 5 |
| redis | `redis-cli ping` | 10s | 5s | 5 |

### 5.2 手动健康检查

```bash
# 检查所有服务健康状态
docker compose -f docker-compose.v3.yml ps

# 应用健康 API
curl -sf http://localhost:3000/api/console/health

# PostgreSQL 连接检查
docker compose -f docker-compose.v3.yml exec postgres pg_isready -U agenthub

# Redis Ping
docker compose -f docker-compose.v3.yml exec redis redis-cli ping
```

### 5.3 查看日志

```bash
# 实时日志
docker compose -f docker-compose.v3.yml logs -f

# 查看特定服务日志
docker compose -f docker-compose.v3.yml logs -f app
docker compose -f docker-compose.v3.yml logs -f postgres
docker compose -f docker-compose.v3.yml logs -f redis

# 最近 100 行
docker compose -f docker-compose.v3.yml logs --tail=100 app
```

### 5.4 资源监控

```bash
# 容器资源使用
docker stats

# 查看特定容器资源
docker stats agenthub-app-1
```

---

## 6. 日常运维

### 6.1 启动 / 停止 / 重启

```bash
# 启动
docker compose -f docker-compose.v3.yml --env-file .env up -d

# 停止
docker compose -f docker-compose.v3.yml down

# 重启
docker compose -f docker-compose.v3.yml restart

# 重启单个服务
docker compose -f docker-compose.v3.yml restart app
```

### 6.2 更新应用

```bash
# 1. 拉取最新代码
git pull

# 2. 重新构建并启动
docker compose -f docker-compose.v3.yml build app
docker compose -f docker-compose.v3.yml up -d

# 3. 验证
curl -sf http://localhost:3000/api/console/health
```

### 6.3 数据库迁移

```bash
# 查看当前迁移状态
docker compose -f docker-compose.v3.yml exec app \
  npx drizzle-kit check --config drizzle.pg.config.ts

# 应用新迁移
docker compose -f docker-compose.v3.yml exec app \
  npx drizzle-kit migrate --config drizzle.pg.config.ts
```

### 6.4 扩容 Worker

调整 Worker 并发数:

```bash
# 在 .env 中设置
BULLMQ_CONCURRENCY=10

# 重启应用生效
docker compose -f docker-compose.v3.yml restart app
```

---

## 7. 备份与恢复

### 7.1 备份 PostgreSQL 数据库

```bash
# 创建备份目录
mkdir -p backups

# 备份
docker compose -f docker-compose.v3.yml exec -T postgres \
  pg_dump -U agenthub agenthub > backups/agenthub-$(date +%Y%m%d).sql

# 压缩备份
gzip backups/agenthub-$(date +%Y%m%d).sql
```

### 7.2 恢复 PostgreSQL 数据库

```bash
# 恢复
docker compose -f docker-compose.v3.yml exec -T postgres \
  psql -U agenthub -d agenthub < backups/agenthub-20260707.sql

# 或从压缩文件恢复
gunzip -c backups/agenthub-20260707.sql.gz | docker compose exec -T postgres \
  psql -U agenthub -d agenthub
```

### 7.3 备份应用数据

```bash
# 备份 agenthub-data 卷内容
docker run --rm \
  -v agenthub-data:/source \
  -v $(pwd)/backups:/backup \
  alpine tar czf /backup/agenthub-data-$(date +%Y%m%d).tar.gz -C /source .
```

### 7.4 自动化备份脚本

```bash
#!/bin/bash
# scripts/docker-backup.sh — 每日备份脚本

BACKUP_DIR="./backups"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p "$BACKUP_DIR"

# 备份 PostgreSQL
docker compose -f docker-compose.v3.yml exec -T postgres \
  pg_dump -U agenthub agenthub | gzip > "$BACKUP_DIR/pg-$DATE.sql.gz"

# 保留最近 30 天备份
find "$BACKUP_DIR" -name "pg-*.sql.gz" -mtime +30 -delete

echo "Backup completed: $BACKUP_DIR/pg-$DATE.sql.gz"
```

---

## 8. 故障排除

### 8.1 app 容器无法启动

**问题:** app 容器反复重启
**排查:**

```bash
# 查看详细日志
docker compose -f docker-compose.v3.yml logs app

# 检查环境变量
docker compose -f docker-compose.v3.yml config

# 检查 PostgreSQL 连接
docker compose -f docker-compose.v3.yml exec app \
  sh -c "wget -qO- http://postgres:5432 || echo 'PG unreachable'"

# 检查 Redis 连接
docker compose -f docker-compose.v3.yml exec app \
  sh -c "wget -qO- http://redis:6379 || echo 'Redis unreachable'"
```

### 8.2 PostgreSQL 连接拒绝

```bash
# 检查 PostgreSQL 日志
docker compose -f docker-compose.v3.yml logs postgres

# 验证 PostgreSQL 健康
docker compose -f docker-compose.v3.yml exec postgres pg_isready -U agenthub

# 检查认证配置
docker compose -f docker-compose.v3.yml exec postgres cat /var/lib/postgresql/data/pg_hba.conf
```

### 8.3 端口冲突

```bash
# 检查端口占用
netstat -tlnp | grep -E ':(3000|5432|6379)'

# 修改端口映射，编辑 .env:
# PORT=3001
# PG_PORT=5433
# REDIS_PORT=6380
```

### 8.4 磁盘空间不足

```bash
# 检查磁盘使用
docker system df

# 清理未使用的资源
docker system prune -af

# 清理特定卷的旧数据
docker compose -f docker-compose.v3.yml down
docker volume rm agenthub_redisdata agenthub_pgdata
# ⚠️ 会删除所有数据！确保已备份
```

### 8.5 Docker Compose 语法错误

```bash
# 验证 Compose 文件
docker compose -f docker-compose.v3.yml config

# 如果配置有误，会显示具体错误位置
```
