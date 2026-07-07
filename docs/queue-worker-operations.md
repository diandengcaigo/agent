# BullMQ 队列与 Worker 操作指南

> **目标:** 管理 AgentHub V3 的分布式任务队列
> **组件:** `queue-service.ts` (BullMQ)
> **最后更新:** 2026-07-07

---

## 目录

1. [队列架构](#1-队列架构)
2. [四类队列说明](#2-四类队列说明)
3. [Worker 启动与管理](#3-worker-启动与管理)
4. [任务添加与生命周期](#4-任务添加与生命周期)
5. [任务重试策略](#5-任务重试策略)
6. [死信队列 (DLQ) 处理](#6-死信队列-dlq-处理)
7. [监控与观测](#7-监控与观测)
8. [故障排除](#8-故障排除)

---

## 1. 队列架构

```
┌──────────────────────────────────────────────────┐
│                    应用进程                        │
├──────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐                │
│  │  API Routes │ │  Services   │                │
│  └──────┬──────┘ └──────┬──────┘                │
│         │               │                       │
│         ▼               ▼                       │
│  ┌──────────────────────────────────────┐       │
│  │        Queue Service                 │       │
│  │  ┌──────────────────────────────┐   │       │
│  │  │  queueService.addJob()       │   │       │
│  │  │  queueService.getJobStatus() │   │       │
│  │  │  queueService.startWorker()  │   │       │
│  │  │  queueService.close()        │   │       │
│  │  └──────────┬───────────────────┘   │       │
│  └─────────────┼────────────────────────┘       │
└────────────────┼─────────────────────────────────┘
                 │
    ┌────────────┴────────────┐
    │         Redis           │
    │  ┌──────────────────┐  │
    │  │  Queue: agent-run│  │
    │  │  Queue: tool-exec│  │
    │  │  Queue: export-job│ │
    │  │  Queue: webhook  │  │
    │  └──────────────────┘  │
    └────────────────────────┘
                 │
    ┌────────────┴────────────┐
    │       Worker 进程       │
    │  ┌──────────────────┐  │
    │  │  agent-run worker│  │
    │  │  (concurrent: 5) │  │
    │  └──────────────────┘  │
    │  ┌──────────────────┐  │
    │  │   DLQ Handler    │  │
    │  └──────────────────┘  │
    └────────────────────────┘
```

---

## 2. 四类队列说明

### 2.1 队列一览

| 队列名称 | 用途 | 优先级 | 默认并发 | 任务示例 |
|---------|------|--------|---------|---------|
| `agent-run` | Agent 执行任务 | 🔴 高 | 5 | 运行 Agent 对话、处理消息 |
| `tool-exec` | 工具执行任务 | 🟡 中 | 5 | 执行 FS/Shell/API 工具 |
| `export-job` | 数据导出任务 | 🟢 低 | 2 | 导出项目数据、生成报告 |
| `webhook-deliver` | Webhook 投递 | 🟡 中 | 3 | 发送 webhook 通知 |

### 2.2 agent-run 队列

**用途**: Agent 执行的异步任务调度

```typescript
// 任务数据示例
{
  agentId: "agent_abc123",
  conversationId: "conv_xyz789",
  input: "创建 TODO 应用",
  orgId: "org_001",
  userId: "user_001"
}
```

**特点**:
- 最高优先级队列
- 需要 Worker 有足够的 AI Provider API 访问权限
- 支持流式响应（通过 SSE）

### 2.3 tool-exec 队列

**用途**: 工具调用的异步执行

```typescript
// 任务数据示例
{
  toolName: "fs_write",
  args: { path: "/tmp/test.txt", content: "hello" },
  conversationId: "conv_xyz789"
}
```

**特点**:
- 用于耗时较长的工具调用
- 支持结果回调

### 2.4 export-job 队列

**用途**: 数据导出任务

```typescript
// 任务数据示例
{
  exportType: "org-audit",
  orgId: "org_001",
  format: "csv",
  filters: { startDate: "2026-01-01", endDate: "2026-07-07" }
}
```

**特点**:
- 低优先级，避免影响主线任务
- 大文件导出支持分块

### 2.5 webhook-deliver 队列

**用途**: Webhook 通知投递

```typescript
// 任务数据示例
{
  webhookId: "wh_001",
  eventType: "task.completed",
  payload: { taskId: "task_123", status: "completed" },
  targetUrl: "https://hooks.example.com/agenthub"
}
```

**特点**:
- 自动重试失败的投递
- 支持签名验证

---

## 3. Worker 启动与管理

### 3.1 启动 Worker

Worker 通过 `queueService.startWorker()` 懒加载启动:

```typescript
import { queueService } from '@/server/queue/queue-service'

// 在应用初始化时启动
async function init() {
  // 启动 agent-run Worker
  queueService.startWorker('agent-run')

  // 启动其他队列 Worker
  queueService.startWorker('tool-exec')
  queueService.startWorker('export-job')
  queueService.startWorker('webhook-deliver')
}
```

### 3.2 配置 Worker 并发数

通过环境变量控制:

```bash
# .env
BULLMQ_CONCURRENCY=10   # 所有 Worker 的默认并发数
```

或在代码中指定:

```typescript
queueService.startWorker('agent-run', {
  host: 'redis.example.com',
  port: 6379,
  // 并发数可在 Worker 创建时通过 options 设置
})
```

### 3.3 Worker 事件监听

```typescript
worker.on('completed', (job) => {
  console.log(`[QueueService] Job ${job.id} completed on ${queueName}`)
})

worker.on('failed', async (job, err) => {
  if (job) {
    await handleFailedJob(job.id, queueName, err, job.attemptsMade, job.data)
  }
})

worker.on('active', (job) => {
  console.log(`[QueueService] Job ${job.id} started processing`)
})

worker.on('progress', (job, progress) => {
  console.log(`[QueueService] Job ${job.id} progress: ${progress}%`)
})
```

### 3.4 关闭 Worker

```typescript
// 优雅关闭所有 Worker 和队列
await queueService.close()
```

---

## 4. 任务添加与生命周期

### 4.1 添加任务

```typescript
// 简单添加
const job = await queueService.addJob('agent-run', {
  agentId: 'agent_001',
  task: '分析数据',
})

// 带选项的任务
const job = await queueService.addJob('export-job', exportData, {
  jobId: 'export-20260707-001',  // 幂等 ID
  delay: 5000,                    // 延迟 5 秒
  priority: 10,                   // 优先级 (1=最高)
  attempts: 5,                    // 最大重试次数
  backoff: {
    type: 'exponential',          // 指数退避
    delay: 2000,                  // 初始延迟
  },
})
```

### 4.2 任务生命周期

```
ADDED → WAITING → ACTIVE → COMPLETED
                     │
                     ├── FAILED → WAITING (重试)
                     │              │
                     │              └── 超过重试上限 → FAILED (最终)
                     │                               │
                     │                               └── DLQ
                     │
                     └── DELAYED → WAITING (延迟后重新入队)
```

### 4.3 查询任务状态

```typescript
const { state, job } = await queueService.getJobStatus('agent-run', 'job_001')

// state: 'completed' | 'failed' | 'active' | 'waiting' | 'delayed' | 'not-found'
```

### 4.4 任务调度选项

| 选项 | 类型 | 说明 |
|------|------|------|
| `jobId` | string | 任务 ID，用于幂等性保证 |
| `delay` | number | 延迟执行 (ms) |
| `priority` | number | 优先级 (1=最高) |
| `attempts` | number | 最大重试次数 (默认 3) |
| `backoff.type` | 'fixed' \| 'exponential' | 退避策略 |
| `backoff.delay` | number | 退避初始延迟 (ms) |
| `timeout` | number | 任务超时 (ms) |
| `removeOnComplete` | boolean | 完成后是否自动删除 |
| `removeOnFail` | boolean | 失败后是否自动删除 |

---

## 5. 任务重试策略

### 5.1 默认重试配置

```typescript
settings: {
  backoffStrategy: (attemptsMade: number) => {
    return Math.min(attemptsMade * 2000, 30000)
  },
}
```

重试延迟示例:

| 重试次数 | 延迟 |
|---------|------|
| 第 1 次 | 2,000 ms |
| 第 2 次 | 4,000 ms |
| 第 3 次 | 6,000 ms |
| ... | ... |
| 第 15+ 次 | 30,000 ms (上限) |

### 5.2 自定义重试策略

```typescript
await queueService.addJob('webhook-deliver', payload, {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 1000,  // 1s → 2s → 4s → 8s → 16s
  },
})
```

### 5.3 重试条件

Worker 处理函数抛出异常时自动触发重试:

```typescript
worker.on('failed', async (job, err) => {
  // 所有失败都会触发 failed 事件
  // 但 BullMQ 会根据 attempts 配置自动重试
  if (job.attemptsMade < (job.opts.attempts || 3)) {
    // 还会自动重试
  } else {
    // 进入最终失败状态 → DLQ
    await handleFailedJob(job.id, queueName, err, job.attemptsMade, job.data)
  }
})
```

---

## 6. 死信队列 (DLQ) 处理

### 6.1 DLQ 机制

当任务超过最大重试次数后，进入死信队列处理流程:

```typescript
export async function handleFailedJob(
  jobId: string,
  queueName: QueueName,
  error: Error,
  attemptsMade: number,
  jobData: unknown,
): Promise<void> {
  console.error(`[DLQ] Job ${jobId} on ${queueName} failed after ${attemptsMade} attempts`)
  console.error(`[DLQ] Error: ${error.message}`)

  // 记录到审计日志
  await logFailedJob({
    jobId,
    queueName,
    error: error.message,
    attemptsMade,
    jobData,
  })

  // 通知管理员（可选）
  // await notifyAdmin({ type: 'queue_job_failed', jobId, queueName, error })
}
```

### 6.2 DLQ 监控指标

| 指标 | 说明 | 告警阈值 |
|------|------|---------|
| DLQ 条目数 | 当前在死信队列中的任务数 | > 10 |
| DLQ 增长率 | 每小时新增的死信任务 | > 5/小时 |
| 特定队列 DLQ | 某队列的死信率 | > 1% |

### 6.3 DLQ 任务重试

```typescript
// 从 DLQ 重新入队
async function retryFromDLQ(jobId: string, queueName: QueueName) {
  // 从历史记录中获取任务数据
  // 重新添加任务
  await queueService.addJob(queueName, jobData, {
    jobId: `${jobId}-retry-${Date.now()}`,
    attempts: 3,
  })
}
```

---

## 7. 监控与观测

### 7.1 内置监控

```typescript
// 获取 Worker 数量
queueService.workerCount
// 返回: 4 (如果有 4 个 Worker 在运行)

// 获取队列数量
queueService.queueCount
// 返回: 4 (4 个队列已注册)
```

### 7.2 使用 BullMQ Dashboard

推荐使用 [BullMQ Dashboard](https://github.com/taskforcesh/bullmq-dashboard) 进行可视化监控:

```bash
# 通过 npx 启动
npx bullmq-dashboard -H localhost -p 6379

# 或使用 Docker
docker run -p 3080:3080 \
  -e REDIS_HOST=host.docker.internal \
  -e REDIS_PORT=6379 \
  taskforcesh/bullmq-dashboard
```

访问 `http://localhost:3080` 查看队列状态。

### 7.3 Redis 监控

```bash
# Redis 信息
redis-cli INFO

# 队列长度
redis-cli LLEN bull:agent-run:wait
redis-cli LLEN bull:tool-exec:wait

# 检查 Redis 内存使用
redis-cli INFO memory
```

### 7.4 健康检查端点

```http
GET /api/console/health
```

响应包括队列状态:

```json
{
  "status": "ok",
  "queue": {
    "workers": 4,
    "queues": 4,
    "redis": "connected"
  }
}
```

---

## 8. 故障排除

### 8.1 Worker 不处理任务

```bash
# 检查 Redis 连接
redis-cli PING

# 检查 Worker 是否启动
# 查看应用日志: "Worker started for queue: agent-run"

# 检查队列中是否有等待任务
redis-cli LLEN bull:agent-run:wait
```

### 8.2 任务持续失败

```bash
# 检查 Worker 日志中 failed 事件的错误信息
# 常见原因:
# 1. AI Provider API Key 无效
# 2. 数据库连接超时
# 3. 资源不足（磁盘/内存）
```

### 8.3 Redis 连接问题

```bash
# 检查 Redis 是否运行
docker compose ps redis

# 检查 Redis 日志
docker compose logs redis

# 测试连接
docker compose exec redis redis-cli PING
# 应返回: PONG
```

### 8.4 队列积压

```bash
# 增加 Worker 并发数
# 在 .env 中设置:
BULLMQ_CONCURRENCY=20

# 或增加 Worker 实例数（多进程）
```

### 8.5 内存问题

```bash
# 如果 Redis 内存耗尽:
redis-cli CONFIG SET maxmemory 512mb
redis-cli CONFIG SET maxmemory-policy allkeys-lru
```
