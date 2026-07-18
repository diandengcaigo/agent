# V10 安全审计报告

> **版本**: V10
> **分支**: `develop/v10`
> **创建日期**: 2026-07-18
> **状态**: 完成

---

## 1. 硬编码密钥检查

### 扫描范围

| 目录 | 状态 |
|------|------|
| `src/server/mesh/` | ✅ 已扫描 |
| `src/server/self-improvement/` | ✅ 已扫描 |
| `src/server/trace-v2/` | ✅ 已扫描 |
| `src/server/guard/` | ✅ 已扫描 |
| `packages/sdk/` | ✅ 已扫描 |

### 搜索模式

`apiKey|API_KEY|api_key|password|PASSWORD|secret|SECRET|authToken|AUTH_TOKEN|accessKey|ACCESS_KEY|privateKey|PRIVATE_KEY`

### 结果

#### ✅ 无真实硬编码密钥

扫描到的匹配项均为**合法使用**，不涉及硬编码凭据泄露：

| 文件 | 匹配项 | 说明 |
|------|--------|------|
| `src/server/mesh/signer.ts` | `MESH_PRIVATE_KEY`, `privateKey` | 从环境变量读取私钥，非硬编码。开发/测试模式自动生成临时密钥对 |
| `src/server/mesh/__tests__/signer.test.ts` | `privateKey` | 测试中动态生成的 Ed25519 密钥对，非硬编码 |
| `src/server/self-improvement/failure-analyzer.ts` | `token_limit`, `tokenCost` | LLM token 计数（非安全凭据） |
| `src/server/self-improvement/outcome-recorder.ts` | `tokenCost`, `tokenTrend` | LLM token 效率指标（非安全凭据） |
| `src/server/guard/injection-rules.ts` | `id_token_by_word` | Prompt 注入检测规则 ID（非凭据） |
| `packages/sdk/src/test-harness.ts` | `tokenEstimate` | LLM token 估算（非安全凭据） |

**结论**: ✅ 源代码中无硬编码 API Key、密码或密钥。

---

## 2. .env 文件检查

| 文件 | 状态 | 说明 |
|------|------|------|
| `.env.example` | ✅ 安全 | 示例模板，值为空或占位符 |
| `.env.example.v3` | ✅ 安全 | Docker Compose 示例模板，值为空或占位符 |
| `.env.local` | ⚠️ **泄露风险** | 包含**真实 API Key**，已提交到仓库 |

### ⚠️ `.env.local` — 检测到的凭据

| 变量名 | 值（部分脱敏） | 风险 |
|--------|---------------|------|
| `AGNES_API_KEY` | `sk-ZcA...S8M1` | **高** — 真实 API Key |
| `LLM_API_KEY` | `sk-Vtr...pLZ0` | **高** — 真实 API Key |
| `AGENTHUB_REAL_SMOKE_API_KEY` | `sk-7b3...ade0` | **高** — 真实 API Key |

**建议**:
1. 将 `.env.local` 加入 `.gitignore`（如尚未加入）
2. 使用 `git rm --cached .env.local` 从跟踪中移除
3. 吊销已暴露的 API Key 并重新生成
4. 考虑使用 GitHub Secret Scanning 或类似工具防止未来泄露

---

## 3. 依赖安全扫描

### 命令
```bash
pnpm audit --registry https://registry.npmjs.org
```

### 结果概览

| 严重级别 | 数量 |
|---------|------|
| 🔴 High | 5 |
| 🟡 Moderate | 12 |
| 🟢 Low | 5 |
| **总计** | **22** |

### 高危漏洞详情

| 包名 | 漏洞 | 影响版本 | 修复版本 | 路径 |
|------|------|---------|---------|------|
| **semver** | ReDoS（正则表达式拒绝服务） | >=6.0.0 <6.3.1 | >=6.3.1 | `electron > @electron/get > semver` |
| **electron** | Use-after-free (offscreen child window paint) | <39.8.1 | >=39.8.1 | `electron` |
| **electron** | Use-after-free (WebContents fullscreen/pointer-lock/keyboard-lock) | <38.8.6 | >=38.8.6 | `electron` |
| **electron** | Use-after-free (PowerMonitor on Windows/macOS) | <38.8.6 | >=38.8.6 | `electron` |
| **electron** | Renderer command-line switch injection | <38.8.6 | >=38.8.6 | `electron` |

### 中危漏洞摘要

- **ejs**: 缺乏某些原型污染防护
- **path-to-regexp**: 潜在 ReDoS
- **electron** × 多项: Use-after-free、数据伪造、命令注入等
- **cross-spawn**: 潜在的 shell 注入
- **better-sqlite3**: 潜在的栈缓冲区溢出（x86 macOS）
- **elliptic**: 密码学实现缺陷
- **undici**: 多协议请求走私
- **ws**: 潜在的数据伪造

### 低危漏洞摘要

- **electron** × 3: Use-after-free、clipboard crash
- **esbuild**: Windows 开发服务器上的任意文件读取
- **ejs**: 模板注入

**建议**:
1. 更新 `electron` 到 >=39.8.1（覆盖多数高危漏洞）
2. 更新 `semver` 到 >=6.3.1
3. 更新 `esbuild` 到 >=0.28.1（Windows 开发环境）
4. 执行 `pnpm update` 进行批量更新

---

## 4. 汇总

| 检查项 | 状态 | 关键发现 |
|--------|------|---------|
| 硬编码密钥 | ✅ 通过 | 源代码中无硬编码凭据 |
| .env 文件 | ⚠️ **需处理** | `.env.local` 含真实 API Key 已提交 |
| 依赖扫描 | ⚠️ **需处理** | 22 个漏洞（5 high, 12 moderate, 5 low） |

### 主要风险

1. **`.env.local` 泄露** — 3 个真实 API Key 被提交到仓库，应立即处理
2. **Electron 版本过旧** — 5 个高危漏洞可通过升级 electron 修复
3. **依赖链风险** — semver ReDoS 影响 electron 构建工具链

---

*由 V10 WP6 安全审计任务自动生成*
