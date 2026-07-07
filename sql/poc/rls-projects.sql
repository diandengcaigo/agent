-- ============================================================================
-- WP-B: 组织级数据隔离 — PostgreSQL Row-Level Security (RLS)
--
-- 基于 org_id 列实现行级安全策略，支持多表隔离。
-- 配合 app.org_id 运行时变量，确保用户只能看到自己所在组织的数据。
--
-- 覆盖表: projects, agentRuns, toolInvocations, projectApprovals, artifacts
-- ============================================================================

-- ─── 1. 启用 RLS ───────────────────────────────────────────────

ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_invocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE artifacts ENABLE ROW LEVEL SECURITY;

-- ─── 2. 组织隔离策略 ───────────────────────────────────────────

-- projects: 通过 org_id 直接关联
CREATE POLICY org_isolation ON projects
  FOR ALL
  USING (
    org_id = COALESCE(
      NULLIF(current_setting('app.org_id', true), ''),
      '__NO_ORG__'
    )::text
  );

-- agent_runs: 通过 conversation -> project -> org_id 链
-- 简化为直接存储 org_id（需要在 agent_runs 表添加 org_id 列）
CREATE POLICY org_isolation ON agent_runs
  FOR ALL
  USING (
    org_id = COALESCE(
      NULLIF(current_setting('app.org_id', true), ''),
      '__NO_ORG__'
    )::text
  );

-- tool_invocations: 通过 project_id -> org_id 链
-- 简化为直接存储 org_id
CREATE POLICY org_isolation ON tool_invocations
  FOR ALL
  USING (
    org_id = COALESCE(
      NULLIF(current_setting('app.org_id', true), ''),
      '__NO_ORG__'
    )::text
  );

-- project_approvals: 通过 project_id -> org_id 链
-- 简化为直接存储 org_id
CREATE POLICY org_isolation ON project_approvals
  FOR ALL
  USING (
    org_id = COALESCE(
      NULLIF(current_setting('app.org_id', true), ''),
      '__NO_ORG__'
    )::text
  );

-- artifacts: 通过 conversation_id -> project -> org_id 链
-- 简化为直接存储 org_id
CREATE POLICY org_isolation ON artifacts
  FOR ALL
  USING (
    org_id = COALESCE(
      NULLIF(current_setting('app.org_id', true), ''),
      '__NO_ORG__'
    )::text
  );

-- ─── 3. 管理员覆盖策略（选配）─────────────────────────────────

-- 允许拥有 agenthub_admin 角色的用户查看所有组织的数据。
-- 注释掉以简化，可按需启用。
-- CREATE POLICY admin_bypass ON projects
--   FOR ALL
--   USING (current_setting('app.user_role', true) = 'agenthub_admin');

-- ─── 4. 使用说明 ────────────────────────────────────────────────

-- 在应用中设置会话上下文：
--   SET app.org_id = 'org_xxx';
--
-- 查询时自动过滤：
--   SELECT * FROM projects;  -- 只返回当前组织的行
--
-- 未设置 org_id 时所有 RLS 策略返回空集（无法访问任何数据）

-- ─── 5. 迁移说明 ────────────────────────────────────────────────

-- 在运行此 SQL 前，需要确保以下列已添加到表中：
--   ALTER TABLE agent_runs ADD COLUMN org_id text;
--   ALTER TABLE tool_invocations ADD COLUMN org_id text;
--   ALTER TABLE project_approvals ADD COLUMN org_id text;
--   ALTER TABLE artifacts ADD COLUMN org_id text;
