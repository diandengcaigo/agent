# 组织与 RBAC 权限管理指南

> **目标:** 使用 AgentHub V3 的多租户组织和 RBAC 权限系统
> **组件:** `org-schema.ts` + `org-scope.ts` + `permission-service.ts`
> **最后更新:** 2026-07-07

---

## 目录

1. [核心概念](#1-核心概念)
2. [组织创建](#2-组织创建)
3. [成员邀请](#3-成员邀请)
4. [角色说明](#4-角色说明)
5. [权限矩阵表](#5-权限矩阵表)
6. [API 参考](#6-api-参考)
7. [数据查询与过滤](#7-数据查询与过滤)
8. [最佳实践](#8-最佳实践)
9. [常见问题](#9-常见问题)

---

## 1. 核心概念

### 1.1 术语

| 术语 | 说明 |
|------|------|
| **Organization (组织)** | 独立的管理单元，拥有自己的成员、项目和设置 |
| **Organization Member** | 组织的成员，关联一个用户和一个角色 |
| **Role (角色)** | 成员在组织中的权限级别 |
| **Owner** | 组织创建者，拥有最高权限 |
| **Admin** | 管理员，可管理成员和设置 |
| **Member** | 成员，可参与项目协作 |
| **Viewer** | 观察者，只读访问 |

### 1.2 关系模型

```
Organization (1) ──→ (N) Organization Members
      │                    │
      │                    ├── User (1)
      │                    └── Role (owner|admin|member|viewer)
      │
      ├── Projects (N)
      ├── Agents (N)
      └── Settings
```

### 1.3 数据隔离

所有资源通过 `orgId` 字段实现多租户隔离:

- 每个项目、Agent、对话等资源属于一个组织
- 用户只能看到自己所属组织的资源
- 跨组织数据不可见（除非显式分享）

---

## 2. 组织创建

### 2.1 通过应用 UI 创建

1. 登录 AgentHub
2. 点击侧边栏组织切换器 (`org-switcher`)
3. 点击 **"Create Organization"**
4. 填写:
   - **名称**: 组织显示名称
   - **Slug**: 组织唯一标识（自动生成，可自定义）
5. 点击 **创建**

> 创建者自动成为组织的 **Owner**（拥有者）。

### 2.2 通过 API 创建

```http
POST /api/orgs
Content-Type: application/json
Authorization: Bearer <token>

{
  "name": "My Team",
  "slug": "my-team"
}
```

响应:

```json
{
  "id": "org_abc123",
  "name": "My Team",
  "slug": "my-team",
  "ownerId": "user_xyz789",
  "createdAt": "2026-07-07T10:00:00Z"
}
```

### 2.3 通过数据库直连

```sql
INSERT INTO organizations (id, name, slug, owner_id, created_at, updated_at)
VALUES ('org_abc123', 'My Team', 'my-team', 'user_xyz789', NOW(), NOW());

INSERT INTO organization_members (id, org_id, user_id, role, joined_at)
VALUES ('mem_001', 'org_abc123', 'user_xyz789', 'owner', NOW());
```

---

## 3. 成员邀请

### 3.1 通过应用 UI 邀请

1. 进入组织设置页面
2. 点击 **"Members"** 标签
3. 点击 **"Invite Member"**
4. 输入用户的邮箱
5. 选择角色: Admin / Member / Viewer
6. 点击 **发送邀请**

### 3.2 通过 API 添加成员

```http
POST /api/orgs/:orgId/members
Content-Type: application/json
Authorization: Bearer <token>

{
  "userId": "user_abc456",
  "role": "member"
}
```

### 3.3 成员列表查询

```http
GET /api/orgs/:orgId/members
Authorization: Bearer <token>
```

响应:

```json
{
  "members": [
    {
      "id": "mem_001",
      "userId": "user_xyz789",
      "userName": "Alice",
      "userEmail": "alice@example.com",
      "role": "owner",
      "joinedAt": "2026-07-07T10:00:00Z"
    },
    {
      "id": "mem_002",
      "userId": "user_abc456",
      "userName": "Bob",
      "userEmail": "bob@example.com",
      "role": "member",
      "joinedAt": "2026-07-07T11:00:00Z"
    }
  ]
}
```

### 3.4 修改成员角色

```http
PATCH /api/orgs/:orgId/members/:memberId
Content-Type: application/json
Authorization: Bearer <token>

{
  "role": "admin"
}
```

### 3.5 移除成员

```http
DELETE /api/orgs/:orgId/members/:memberId
Authorization: Bearer <token>
```

---

## 4. 角色说明

### 4.1 Owner（拥有者）

**权限级别: 最高**

Owner 是组织的创建者，拥有组织的全部权限:

- ✅ 所有操作权限
- ✅ 删除组织
- ✅ 转移所有权
- ✅ 管理所有成员（包括 Admin）
- ⚠️ **一个组织只有一个 Owner**

### 4.2 Admin（管理员）

**权限级别: 高**

Admin 可以管理组织的日常运营:

- ✅ 查看所有资源
- ✅ 创建、编辑、删除项目
- ✅ 邀请和移除成员
- ✅ 修改成员角色（不能修改 Owner）
- ✅ 修改组织设置
- ❌ 不可删除组织
- ❌ 不可转移所有权

### 4.3 Member（成员）

**权限级别: 中**

Member 可以参与项目协作:

- ✅ 查看组织资源
- ✅ 创建和编辑项目
- ✅ 创建和编辑 Agent
- ✅ 参与对话和任务
- ❌ 不可管理成员
- ❌ 不可删除项目
- ❌ 不可修改设置

### 4.4 Viewer（观察者）

**权限级别: 低**

Viewer 只能查看资源:

- ✅ 查看项目
- ✅ 查看 Agent
- ✅ 查看成员列表
- ❌ 不可创建或编辑任何资源
- ❌ 不可参与对话

---

## 5. 权限矩阵表

### 5.1 资源操作权限

| 资源 | 操作 | Owner | Admin | Member | Viewer |
|------|------|-------|-------|--------|--------|
| **Organization** | | | | | |
| | 查看信息 | ✅ | ✅ | ✅ | ✅ |
| | 编辑信息 | ✅ | ✅ | ❌ | ❌ |
| | 删除 | ✅ | ❌ | ❌ | ❌ |
| | 转移所有权 | ✅ | ❌ | ❌ | ❌ |
| **Member** | | | | | |
| | 查看列表 | ✅ | ✅ | ✅ | ✅ |
| | 邀请 | ✅ | ✅ | ❌ | ❌ |
| | 移除 | ✅ | ✅ | ❌ | ❌ |
| | 修改角色 | ✅ | ✅ * | ❌ | ❌ |
| **Project** | | | | | |
| | 查看 | ✅ | ✅ | ✅ | ✅ |
| | 创建 | ✅ | ✅ | ✅ | ❌ |
| | 编辑 | ✅ | ✅ | ✅ | ❌ |
| | 删除 | ✅ | ✅ | ❌ | ❌ |
| **Agent** | | | | | |
| | 查看 | ✅ | ✅ | ✅ | ✅ |
| | 创建 | ✅ | ✅ | ✅ | ❌ |
| | 编辑 | ✅ | ✅ | ✅ | ❌ |
| | 删除 | ✅ | ✅ | ❌ | ❌ |
| **Settings** | | | | | |
| | 查看 | ✅ | ✅ | ❌ | ❌ |
| | 修改 | ✅ | ✅ | ❌ | ❌ |

> \* Admin 不能修改 Owner 的角色，且不能将其他成员提升为 Owner。

### 5.2 API 端点权限

| API 端点 | Method | 所需角色 |
|----------|--------|---------|
| `/api/orgs` | GET | member+ |
| `/api/orgs` | POST | authenticated |
| `/api/orgs/:id` | GET | member+ |
| `/api/orgs/:id` | PATCH | admin+ |
| `/api/orgs/:id` | DELETE | owner |
| `/api/orgs/:id/members` | GET | member+ |
| `/api/orgs/:id/members` | POST | admin+ |
| `/api/orgs/:id/members/:mid` | PATCH | admin+ |
| `/api/orgs/:id/members/:mid` | DELETE | admin+ |
| `/api/orgs/:id/projects` | GET | member+ |
| `/api/orgs/:id/projects` | POST | member+ |
| `/api/orgs/:id/projects/:pid` | DELETE | admin+ |

---

## 6. API 参考

### 6.1 组织 CRUD

```http
# 创建组织
POST   /api/orgs                        # body: { name, slug? }

# 获取组织列表
GET    /api/orgs

# 获取组织详情
GET    /api/orgs/:orgId

# 更新组织
PATCH  /api/orgs/:orgId                 # body: { name?, slug? }

# 删除组织
DELETE /api/orgs/:orgId

# 切换当前组织
POST   /api/orgs/:orgId/switch
```

### 6.2 成员管理

```http
# 获取成员列表
GET    /api/orgs/:orgId/members

# 添加成员
POST   /api/orgs/:orgId/members         # body: { userId, role }

# 修改成员角色
PATCH  /api/orgs/:orgId/members/:memberId  # body: { role }

# 移除成员
DELETE /api/orgs/:orgId/members/:memberId
```

### 6.3 组织级资源

```http
# 获取组织下的项目
GET    /api/orgs/:orgId/projects

# 在组织下创建项目
POST   /api/orgs/:orgId/projects        # body: { name, ... }

# 获取组织下的 Agent
GET    /api/orgs/:orgId/agents
```

---

## 7. 数据查询与过滤

### 7.1 Org Scope Middleware

```typescript
// 中间件: 检查用户是否有权访问组织
const role = await requireOrgAccess(db, userId, orgId)
// role: 'owner' | 'admin' | 'member' | 'viewer'

// 中间件: 检查用户是否有特定权限
const role = await requireOrgAccess(db, userId, orgId, 'project', 'create')
```

### 7.2 数据过滤

```typescript
// 自动按 orgId 过滤
const filtered = filterByOrg(db.select().from(projects), orgId)
```

### 7.3 项目访问断言

```typescript
// 检查用户是否有权访问特定项目
await assertProjectAccess(db, userId, projectId, 'read')
await assertProjectAccess(db, userId, projectId, 'update')
await assertProjectAccess(db, userId, projectId, 'delete')
```

---

## 8. 最佳实践

### 8.1 组织命名规范

- 使用有意义的名称，便于成员识别
- Slug 使用小写字母和连字符（如 `my-team`）
- 避免使用特殊字符

### 8.2 角色分配建议

| 场景 | 推荐角色 | 原因 |
|------|---------|------|
| 团队负责人 | Owner | 拥有完全控制权 |
| 技术负责人 | Admin | 可管理成员和项目 |
| 开发人员 | Member | 可参与协作 |
| 项目经理 | Admin | 可查看所有项目进度 |
| 外部审计 | Viewer | 只读访问 |
| 实习生 | Member | 可学习但不可删除 |

### 8.3 安全建议

- Owner 账号启用 OIDC 认证（不要使用本地凭据）
- Admin 数量控制在合理范围（通常 2-3 人）
- 定期审查成员列表，移除不再需要访问的成员
- 对 Viewer 角色的数据访问做好审计

### 8.4 迁移注意事项

从单用户模式迁移到组织模式时:

1. 先创建组织
2. 将现有项目关联到组织（设置 orgId）
3. 邀请现有用户加入
4. 逐步启用 RBAC enforcement

---

## 9. 常见问题

### Q: 组织功能在单用户模式下可用吗？

**不可用。** 组织功能需要 PostgreSQL + OIDC 组合使用。在本地 SQLite 模式下，组织功能默认禁用。

### Q: 如何转移 Owner？

当前 Owner 通过数据库直连或 API 直接修改 `organizations.owner_id` 字段。

### Q: 用户可加入多个组织吗？

可以。一个用户可以是多个组织的成员，在不同组织中可能有不同角色。

### Q: 组织删除后的数据如何处理？

删除组织时:
- 组织成员记录级联删除
- 组织下的项目、Agent、对话等资源需要手动处理（当前不会自动删除）
- 建议在删除组织前先迁移或备份重要数据

### Q: Viewer 可以下载文件吗？

Viewer 只能查看资源列表和详情，**不能**下载工作区文件或访问 Agent 生成的产物。
