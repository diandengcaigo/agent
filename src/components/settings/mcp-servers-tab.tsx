'use client'

import {
  AlertTriangle,
  Eye,
  KeyRound,
  Loader2,
  Plus,
  Power,
  Server,
  Trash2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { McpServerRow } from '@/db/schema'
import type { McpServerPreviewResult } from '@/lib/api'
import {
  assessMcpCommandRisk,
  isMcpCommandRiskAcknowledgementRequired,
} from '@/shared/mcp-command-risk'

export interface McpServerForm {
  name: string
  transport: 'stdio' | 'sse'
  command: string
  argsText: string
  envText: string
  url: string
  headersText: string
  authType: 'none' | 'oauth_client_credentials' | 'oauth_authorization_code'
  oauthClientId: string
  oauthClientSecret: string
  oauthScope: string
  oauthRedirectUri: string
  trust: 'always' | 'ask'
  enabled: boolean
}

function KeyValueTextArea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-1.5">
      <label className="text-xs font-medium">{label}</label>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={'KEY=value\nTOKEN=${TOKEN_ENV}'}
        className="min-h-16 font-mono text-xs"
      />
      <p className="text-[11px] leading-4 text-muted-foreground">
        一行一个 key=value。可用 {'${ENV_NAME}'} 引用环境变量，避免把密钥写入数据库。
      </p>
    </div>
  )
}

function McpServerPreviewResultView({ preview }: { preview: McpServerPreviewResult }) {
  if (!preview.ok) {
    return (
      <div className="mt-2 rounded-md border border-destructive/30 bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive">
        {preview.error}
      </div>
    )
  }

  if (preview.tools.length === 0) {
    return (
      <div className="mt-2 rounded-md border px-2 py-1.5 text-[11px] text-muted-foreground">
        连接成功，但没有返回工具。
      </div>
    )
  }

  return (
    <div className="mt-2 rounded-md border bg-muted/30 px-2 py-1.5">
      <div className="mb-1 text-[11px] font-medium">工具预览 · {preview.tools.length}</div>
      <div className="space-y-1">
        {preview.tools.slice(0, 8).map((tool) => (
          <div key={tool.exportedName} className="min-w-0 text-[11px]">
            <code className="block truncate font-mono">{tool.exportedName}</code>
            {tool.description ? (
              <p className="truncate text-muted-foreground">{tool.description}</p>
            ) : null}
          </div>
        ))}
        {preview.tools.length > 8 ? (
          <div className="text-[11px] text-muted-foreground">
            还有 {preview.tools.length - 8} 个工具未展开。
          </div>
        ) : null}
      </div>
    </div>
  )
}

function McpServersSettings({
  servers,
  form,
  riskAcknowledged,
  editingId,
  loading,
  busy,
  error,
  onFormChange,
  onRiskAcknowledgedChange,
  onEdit,
  onReset,
  onSubmit,
  onToggle,
  onDelete,
  previewBusyId,
  previewById,
  onPreview,
  onStartOAuth,
  oauthBusyId,
}: {
  servers: McpServerRow[]
  form: McpServerForm
  riskAcknowledged: boolean
  editingId: string | null
  loading: boolean
  busy: boolean
  error: string | null
  onFormChange: (form: McpServerForm) => void
  onRiskAcknowledgedChange: (acknowledged: boolean) => void
  onEdit: (server: McpServerRow) => void
  onReset: () => void
  onSubmit: () => void
  onToggle: (server: McpServerRow) => void
  onDelete: (server: McpServerRow) => void
  previewBusyId: string | null
  previewById: Record<string, McpServerPreviewResult>
  onPreview: (server: McpServerRow) => void
  onStartOAuth: (server: McpServerRow) => void
  oauthBusyId: string | null
}) {
  const commandRisk = assessMcpCommandRisk(form)
  const requiresRiskAcknowledgement = isMcpCommandRiskAcknowledgementRequired(commandRisk)
  const canSubmit = form.name.trim().length > 0 &&
    (form.transport === 'stdio' ? form.command.trim().length > 0 : form.url.trim().length > 0)

  return (
    <div className="grid min-h-0 gap-4 xl:grid-cols-[minmax(28rem,1.08fr)_minmax(28rem,0.92fr)]">
      <section className="rounded-lg border bg-muted/30 p-3 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Server className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">外部 MCP server</h3>
          </div>
          <span className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {editingId ? '编辑' : '新增'}
          </span>
        </div>

        <div className="grid gap-2">
          <div className="grid gap-1.5">
            <label className="text-xs font-medium">名称</label>
            <Input
              value={form.name}
              onChange={(event) => onFormChange({ ...form, name: event.target.value })}
              placeholder="filesystem"
              className="font-mono text-xs"
            />
            <p className="text-[11px] leading-4 text-muted-foreground">
              命名空间只允许小写字母、数字和下划线，不能使用保留名 agenthub，工具会以 mcp__name__tool 暴露。
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Transport
              <select
                value={form.transport}
                onChange={(event) =>
                  onFormChange({ ...form, transport: event.target.value as 'stdio' | 'sse' })
                }
                className="h-9 rounded-md border bg-background px-2 text-xs"
              >
                <option value="stdio">stdio</option>
                <option value="sse">sse</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              信任策略
              <select
                value={form.trust}
                onChange={(event) =>
                  onFormChange({ ...form, trust: event.target.value as 'always' | 'ask' })
                }
                className="h-9 rounded-md border bg-background px-2 text-xs"
              >
                <option value="ask">ask</option>
                <option value="always">always</option>
              </select>
            </label>
          </div>

          {form.transport === 'stdio' ? (
            <>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">Command</label>
                <Input
                  value={form.command}
                  onChange={(event) => onFormChange({ ...form, command: event.target.value })}
                  placeholder="npx"
                  className="font-mono text-xs"
                />
              </div>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">Args</label>
                <Textarea
                  value={form.argsText}
                  onChange={(event) => onFormChange({ ...form, argsText: event.target.value })}
                  placeholder={'-y\n@modelcontextprotocol/server-filesystem\nE:\\\\workspace'}
                  className="min-h-20 font-mono text-xs"
                />
              </div>
              <KeyValueTextArea
                label="Env"
                value={form.envText}
                onChange={(value) => onFormChange({ ...form, envText: value })}
              />
            </>
          ) : (
            <>
              <div className="grid gap-1.5">
                <label className="text-xs font-medium">URL</label>
                <Input
                  value={form.url}
                  onChange={(event) => onFormChange({ ...form, url: event.target.value })}
                  placeholder="https://example.com/sse"
                  className="font-mono text-xs"
                />
              </div>
              <label className="grid gap-1.5 text-xs font-medium">
                Auth
                <select
                  value={form.authType}
                  onChange={(event) =>
                    onFormChange({
                      ...form,
                      authType: event.target.value as
                        | 'none'
                        | 'oauth_client_credentials'
                        | 'oauth_authorization_code',
                      headersText: event.target.value === 'none' ? form.headersText : '',
                    })
                  }
                  className="h-9 rounded-md border bg-background px-2 text-xs"
                >
                  <option value="none">static headers / none</option>
                  <option value="oauth_client_credentials">OAuth client credentials</option>
                  <option value="oauth_authorization_code">OAuth browser authorization</option>
                </select>
              </label>
              {form.authType === 'none' ? (
                <KeyValueTextArea
                  label="Headers"
                  value={form.headersText}
                  onChange={(value) => onFormChange({ ...form, headersText: value })}
                />
              ) : null}
              {form.authType === 'oauth_client_credentials' ? (
                <div className="grid gap-2 rounded-md border bg-background p-2">
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client ID</label>
                    <Input
                      value={form.oauthClientId}
                      onChange={(event) => onFormChange({ ...form, oauthClientId: event.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client Secret</label>
                    <Input
                      value={form.oauthClientSecret}
                      onChange={(event) => onFormChange({ ...form, oauthClientSecret: event.target.value })}
                      type="password"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Scope</label>
                    <Input
                      value={form.oauthScope}
                      onChange={(event) => onFormChange({ ...form, oauthScope: event.target.value })}
                      placeholder="read write"
                      className="font-mono text-xs"
                    />
                  </div>
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      支持静态 headers、OAuth client_credentials，以及浏览器 OAuth Authorization Code + PKCE。
                    </p>
                </div>
              ) : null}
              {form.authType === 'oauth_authorization_code' ? (
                <div className="grid gap-2 rounded-md border bg-background p-2">
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client ID</label>
                    <Input
                      value={form.oauthClientId}
                      onChange={(event) => onFormChange({ ...form, oauthClientId: event.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Client Secret</label>
                    <Input
                      value={form.oauthClientSecret}
                      onChange={(event) => onFormChange({ ...form, oauthClientSecret: event.target.value })}
                      type="password"
                      className="font-mono text-xs"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Redirect URI</label>
                    <Input
                      value={form.oauthRedirectUri}
                      onChange={(event) => onFormChange({ ...form, oauthRedirectUri: event.target.value })}
                      placeholder="http://localhost:3000/api/mcp-servers/oauth/callback"
                      className="font-mono text-xs"
                    />
                    <p className="text-[11px] leading-4 text-muted-foreground">
                      留空时会使用本地默认回调地址。token 会存到 MCP server 记录里，刷新由 SDK 自动处理。
                    </p>
                  </div>
                  <div className="grid gap-1.5">
                    <label className="text-xs font-medium">OAuth Scope</label>
                    <Input
                      value={form.oauthScope}
                      onChange={(event) => onFormChange({ ...form, oauthScope: event.target.value })}
                      placeholder="read write"
                      className="font-mono text-xs"
                    />
                  </div>
                  <p className="text-[11px] leading-4 text-muted-foreground">
                    这是 browser / authorization_code flow：AgentHub 会把 PKCE verifier、token 与 discovery 状态存到
                    当前 MCP server 记录里，access token 过期后按 refresh token 自动续期。
                  </p>
                </div>
              ) : null}
            </>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) => onFormChange({ ...form, enabled: event.currentTarget.checked })}
              className="size-4 rounded border-input accent-primary"
            />
            启用
          </label>

          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
            外部 MCP server 在 AgentHub workspace 沙箱之外运行。只登记你信任的命令、URL 和密钥。
          </div>

          {requiresRiskAcknowledgement ? (
            <div
              className={
                commandRisk.level === 'high'
                  ? 'rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-4 text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100'
                  : 'rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100'
              }
            >
              <div className="mb-1 flex items-center gap-1.5 font-medium">
                <AlertTriangle className="size-3.5" />
                {commandRisk.level === 'high' ? '高风险 MCP 命令' : '需要确认的 MCP 命令'}
              </div>
              <ul className="mb-2 list-disc space-y-0.5 pl-4">
                {commandRisk.reasons.map((reason: string) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <label className="inline-flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={riskAcknowledged}
                  onChange={(event) => onRiskAcknowledgedChange(event.currentTarget.checked)}
                  className="mt-0.5 size-4 rounded border-input accent-primary"
                />
                <span>我确认这个 MCP server 会在 AgentHub 沙箱之外执行，并信任该命令。</span>
              </label>
            </div>
          ) : null}

          {error ? <div className="text-[11px] text-destructive">{error}</div> : null}

          <div className="flex justify-end gap-1.5">
            {editingId ? (
              <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={busy}>
                取消
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              onClick={onSubmit}
              disabled={!canSubmit || busy || (requiresRiskAcknowledgement && !riskAcknowledged)}
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
              {editingId ? '保存 MCP server' : '添加 MCP server'}
            </Button>
          </div>
        </div>
      </section>

      <section className="space-y-2 xl:min-h-0 xl:overflow-y-auto xl:pl-1">
        {loading ? (
          <div className="flex h-16 items-center justify-center rounded-lg border">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        ) : servers.length === 0 ? (
          <div className="rounded-lg border px-3 py-6 text-center text-xs text-muted-foreground">
            还没有登记外部 MCP server。
          </div>
        ) : (
          servers.map((server) => {
            const preview = previewById[server.id]
            const previewBusy = previewBusyId === server.id
            return (
              <div key={server.id} className="rounded-lg border bg-background px-3 py-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">{server.name}</span>
                      <code className="rounded bg-muted px-1 py-0.5 text-[10px]">{server.transport}</code>
                      <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                        {server.trust}
                      </span>
                      {!server.enabled ? (
                        <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                          disabled
                        </span>
                      ) : null}
                      {server.authType === 'oauth_authorization_code' ? (
                        <span className="rounded border px-1 py-0.5 text-[10px] text-muted-foreground">
                          {server.oauthTokens ? 'oauth ready' : 'oauth pending'}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      {server.transport === 'stdio'
                        ? [server.command, ...(server.args ?? [])].filter(Boolean).join(' ')
                        : server.url}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-shrink-0 sm:flex-wrap sm:justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="测试连接并列出工具"
                      onClick={() => onPreview(server)}
                      disabled={busy || !!previewBusyId}
                      className="w-full sm:w-auto"
                    >
                      {previewBusy ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="启用/禁用"
                      onClick={() => onToggle(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      <Power className="size-4" />
                    </Button>
                    {server.authType === 'oauth_authorization_code' ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onStartOAuth(server)}
                        disabled={busy || oauthBusyId === server.id}
                        title="开始 browser OAuth"
                        className="w-full sm:w-auto"
                      >
                        {oauthBusyId === server.id ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                        授权
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onEdit(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      编辑
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="删除"
                      onClick={() => onDelete(server)}
                      disabled={busy}
                      className="w-full sm:w-auto"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {preview ? <McpServerPreviewResultView preview={preview} /> : null}
              </div>
            )
          })
        )}
      </section>
    </div>
  )
}

export default McpServersSettings
