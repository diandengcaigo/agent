# Auth.js / OIDC 认证配置指南

> **目标:** 配置 AgentHub V3 的身份认证系统
> **组件:** Auth.js (NextAuth v5) + GitHub OAuth + Credentials
> **最后更新:** 2026-07-07

---

## 目录

1. [认证架构](#1-认证架构)
2. [GitHub OAuth 注册步骤](#2-github-oauth-注册步骤)
3. [环境变量配置](#3-环境变量配置)
4. [Local Mode 共存](#4-local-mode-共存)
5. [Auth.js 配置详解](#5-authjs-配置详解)
6. [JWT 与会话管理](#6-jwt-与会话管理)
7. [数据库 Schema](#7-数据库-schema)
8. [常见问题](#8-常见问题)

---

## 1. 认证架构

```
┌────────────────────────────────────────────┐
│              用户浏览器                      │
└────────────────┬───────────────────────────┘
                 │
                 ▼
┌────────────────────────────────────────────┐
│           Auth.js (NextAuth v5)             │
├────────────────┬───────────────────────────┤
│   GitHub       │   Credentials              │
│   Provider     │   Provider                 │
│   (生产环境)    │   (本地开发/回退)           │
├────────────────┴───────────────────────────┤
│            JWT Strategy                      │
│   ┌─────────────────────────────────┐       │
│   │  JWT Callback → 注入 userId     │       │
│   │  Session Callback → 注入 role   │       │
│   │  Session Callback → 注入 orgId  │       │
│   └─────────────────────────────────┘       │
├────────────────────────────────────────────┤
│          Drizzle PostgreSQL Adapter          │
│   ┌─────────────────────────────────┐       │
│   │  auth_users                     │       │
│   │  auth_accounts                  │       │
│   │  auth_sessions                  │       │
│   │  verification_tokens            │       │
│   └─────────────────────────────────┘       │
└────────────────────────────────────────────┘
```

### 双 Provider 策略

| Provider | 场景 | 是否需要配置 | 用户身份 |
|----------|------|-------------|---------|
| GitHub OAuth | 生产部署 | 需要 GitHub OAuth App | 真实用户 |
| Credentials | 本地开发 / 单用户 | 无需配置 | `dev@localhost` |

---

## 2. GitHub OAuth 注册步骤

### 2.1 创建 GitHub OAuth App

1. 登录 GitHub → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**

2. 填写表单:

   | 字段 | 值 |
   |------|-----|
   | **Application name** | `AgentHub` (或您的应用名) |
   | **Homepage URL** | `https://your-domain.com` (生产环境) 或 `http://localhost:3000` (开发) |
   | **Authorization callback URL** | `https://your-domain.com/api/auth/callback/github` (生产) 或 `http://localhost:3000/api/auth/callback/github` (开发) |

3. 点击 **Register application**

4. 记录生成的 **Client ID** 和 **Client Secret**

### 2.2 设置回调 URL

回调 URL 格式固定为:

```
<BASE_URL>/api/auth/callback/github
```

例如:
- 生产环境: `https://agenthub.example.com/api/auth/callback/github`
- 开发环境: `http://localhost:3000/api/auth/callback/github`
- Docker 内部: `http://localhost:3000/api/auth/callback/github`

> **重要:** GitHub OAuth 回调 URL 必须与配置完全一致，包括 protocol、host、端口。

---

## 3. 环境变量配置

### 3.1 完整配置清单

```bash
# .env 或 .env.local

# === Auth (REQUIRED) ===
# 生成方法: openssl rand -base64 32
AUTH_SECRET=your-strong-random-secret-here

# === GitHub OAuth (可选) ===
# 留空则仅使用 Credentials Provider (local mode)
GITHUB_CLIENT_ID=your-github-oauth-client-id
GITHUB_CLIENT_SECRET=your-github-oauth-client-secret

# === 可选: 认证页面自定义 ===
# 默认: /auth/signin
# AUTH_SIGNIN_PAGE=/custom-signin
```

### 3.2 生成 AUTH_SECRET

`AUTH_SECRET` 用于 JWT 签名和会话加密:

```bash
# Linux / macOS
openssl rand -base64 32
# 输出示例: xK8hL9mN2pQ4rS6tU8vW0xY2zA4bC6dE8fG0hI2jK4=

# Windows (PowerShell)
[Convert]::ToBase64String((1..32 | ForEach { Get-Random -Max 256 }))

# Docker (如果没有 openssl)
docker run --rm alpine openssl rand -base64 32
```

> **⚠️ 重要:** 生产环境中 AUTH_SECRET 必须是一个强随机字符串。**切勿使用默认值 `change-me-in-production`。**

---

## 4. Local Mode 共存

### 4.1 工作机制

AgentHub 始终提供两个 Provider，根据配置自动降级:

```typescript
providers: [
  GitHub,              // 当 GITHUB_CLIENT_ID 为空时自动禁用
  Credentials({        // 始终可用，作为 local mode 回退
    name: 'local-dev',
    async authorize(credentials) {
      return {
        id: 'local-dev-user',
        name: 'Local Developer',
        email: credentials?.email || 'dev@localhost',
        role: 'admin',
      }
    },
  }),
]
```

### 4.2 场景对照

| 场景 | GitHub Client ID | 可用登录方式 | 用户 ID |
|------|-----------------|-------------|---------|
| 生产部署 | 已配置 | GitHub OAuth + 本地凭据 | 真实 GitHub ID |
| 本地开发 | 未设置 | 本地凭据 (自动) | `local-dev-user` |
| Docker 测试 | 已配置 | GitHub OAuth | 真实 GitHub ID |
| CI 测试 | 未设置 | 本地凭据 | `local-dev-user` |

### 4.3 登录页面行为

- **GitHub 已配置**: 登录页显示 GitHub 登录按钮 + 本地凭据输入框
- **GitHub 未配置**: 登录页仅显示本地凭据表单，或自动以 `dev@localhost` 登录

---

## 5. Auth.js 配置详解

### 5.1 核心配置

文件位置: `src/server/auth/auth-config.ts`

```typescript
export const authConfig: NextAuthConfig = {
  providers: [
    GitHub,
    Credentials({
      name: 'local-dev',
      credentials: {
        email: { label: 'Email', type: 'email' },
      },
      async authorize(credentials) {
        const email = typeof credentials?.email === 'string'
          ? credentials.email
          : 'dev@localhost'
        return {
          id: 'local-dev-user',
          name: 'Local Developer',
          email,
          image: null,
          role: 'admin',
        }
      },
    }),
  ],
  session: { strategy: 'jwt' },
  pages: { signIn: '/auth/signin' },
  trustHost: true,
}
```

### 5.2 Session 类型增强

```typescript
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      orgId?: string      // 当前组织 ID
      role: string         // 当前角色
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }
}
```

### 5.3 Callbacks 详解

```typescript
callbacks: {
  // JWT Callback — 用户登录时触发
  async jwt({ token, user }) {
    if (user) {
      token.role = user.role
      token.orgId = user.orgId
    }
    return token
  },

  // Session Callback — 每次会话请求时触发
  async session({ session, token }) {
    if (session.user) {
      session.user.id = token.sub ?? ''
      session.user.role = token.role ?? 'user'
      session.user.orgId = token.orgId
    }
    return session
  },
}
```

---

## 6. JWT 与会话管理

### 6.1 JWT Token 结构

```json
{
  "sub": "local-dev-user",
  "role": "admin",
  "orgId": "org_abc123",
  "iat": 1720000000,
  "exp": 1720086400
}
```

### 6.2 会话生命周期

| 事件 | 行为 |
|------|------|
| 登录 | 创建 JWT Token，设置 session cookie |
| 页面访问 | middleware 校验 JWT，注入 session.user |
| API 调用 | getServerSession() 获取当前用户 |
| 登出 | 清除 session cookie |
| Token 过期 | 自动跳转登录页 |

### 6.3 Middleware 集成

```typescript
// src/middleware.ts
export { auth as middleware } from '@/server/auth/auth-config'

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
}
```

---

## 7. 数据库 Schema

### 7.1 表结构

文件位置: `src/db/auth-schema.ts`

```sql
-- auth_users
CREATE TABLE auth_users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT NOT NULL,
  email_verified TIMESTAMP,
  image TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- auth_accounts
CREATE TABLE auth_accounts (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  refresh_token TEXT,
  access_token TEXT,
  expires_at INTEGER,
  token_type TEXT,
  scope TEXT,
  id_token TEXT,
  session_state TEXT,
  PRIMARY KEY (provider, provider_account_id)
);

-- auth_sessions
CREATE TABLE auth_sessions (
  id TEXT PRIMARY KEY,
  session_token TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  expires TIMESTAMP NOT NULL
);

-- verification_tokens
CREATE TABLE verification_tokens (
  identifier TEXT NOT NULL,
  token TEXT NOT NULL,
  expires TIMESTAMP NOT NULL,
  PRIMARY KEY (identifier, token)
);
```

### 7.2 与组织模型的关联

```
auth_users ──┬── organization_members(user_id) ── organizations
             │
             └── organizations(owner_id)
```

---

## 8. 常见问题

### 8.1 GitHub OAuth 回调错误

**错误:** `redirect_uri_mismatch`
**解决方案:** 检查 GitHub OAuth App 设置中的回调 URL 是否与部署地址完全一致。

### 8.2 生产环境 HTTPS 要求

GitHub OAuth 要求生产环境的回调 URL 使用 HTTPS。在开发环境中可以使用 HTTP。

### 8.3 AUTH_SECRET 变更后果

变更 `AUTH_SECRET` 会使所有现有 JWT Token 失效，所有用户需要重新登录。

### 8.4 本地模式无法登录

确保 `AUTH_SECRET` 已设置。即使使用 Credentials Provider，也需要 AUTH_SECRET 签名。

### 8.5 增加更多 OIDC Provider

```typescript
// 在 auth-config.ts 中添加
import Google from 'next-auth/providers/google'
import AzureAD from 'next-auth/providers/azure-ad'

providers: [
  GitHub,
  Google,        // 新增: Google OAuth
  AzureAD,       // 新增: Microsoft Azure AD
  Credentials({ ... }),
]
```

> 更多 Provider 支持计划在 v3.1 中正式提供。
