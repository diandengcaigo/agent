'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { AgentCreateWizard } from '@/components/agent-create-wizard'
import { CreateAgentDialog } from '@/components/create-agent-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { AgentRow } from '@/db/schema'
import {
  createAgent,
  requestGlobalAgentDraftReview,
  resolveGlobalAgentDraftReview,
  type CreateAgentBody,
} from '@/lib/api'
import type { AgentConfigDraft } from '@/shared/agent-builder-config'
import type { GlobalAgentDraftReviewRecord } from '@/shared/roadmap-domain-contracts'
import { useAppStore } from '@/stores/app-store'

function buildCreateBodyFromDraft(draft: AgentConfigDraft, review: GlobalAgentDraftReviewRecord): CreateAgentBody {
  const isSdkAgent = draft.adapterName === 'claude-code' || draft.adapterName === 'codex'

  return {
    name: draft.name.trim(),
    avatar: draft.avatar,
    description: draft.description.trim(),
    capabilities: draft.capabilities,
    systemPrompt: draft.systemPrompt.trim(),
    adapterName: draft.adapterName,
    modelProvider: isSdkAgent ? undefined : draft.modelProvider,
    modelId: draft.modelId?.trim() || undefined,
    toolNames: isSdkAgent ? [] : draft.toolNames,
    mcpServerIds: [],
    workspacePathAllowlist: [],
    supportsVision: draft.supportsVision,
    skillIds: [],
    draftReviewId: review.id,
  }
}

export function NuwaAgentCreatePage() {
  const router = useRouter()
  const upsertAgent = useAppStore((state) => state.upsertAgent)
  const [creating, setCreating] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [resolvingReview, setResolvingReview] = useState(false)
  const [detailDraft, setDetailDraft] = useState<AgentConfigDraft | null>(null)
  const [createdAgent, setCreatedAgent] = useState<AgentRow | null>(null)
  const [latestReview, setLatestReview] = useState<GlobalAgentDraftReviewRecord | null>(null)

  async function handleCreate(draft: AgentConfigDraft) {
    if (latestReview?.approvalStatus !== 'APPROVED') {
      throw new Error('Nuwa manual draft creation requires an approved review record.')
    }
    setCreating(true)
    try {
      const created = await createAgent(buildCreateBodyFromDraft(draft, latestReview))
      upsertAgent(created)
      setCreatedAgent(created)
    } finally {
      setCreating(false)
    }
  }

  async function handleResolveReview(review: GlobalAgentDraftReviewRecord, status: 'APPROVED' | 'REJECTED') {
    setResolvingReview(true)
    try {
      const resolved = await resolveGlobalAgentDraftReview(review.id, {
        expectedVersion: review.approvalVersion,
        status,
        resolvedBy: 'operator',
        decisionReason: status === 'APPROVED'
          ? 'Manual Nuwa draft approved for controlled agent creation.'
          : 'Manual Nuwa draft rejected before agent creation.',
      })
      setLatestReview(resolved)
      return resolved
    } finally {
      setResolvingReview(false)
    }
  }

  async function handleRequestReview(draft: AgentConfigDraft) {
    setReviewing(true)
    try {
      const result = await requestGlobalAgentDraftReview({
        requestedBy: 'operator',
        reason: 'Manual /agents/new draft review before promoting this candidate into a reusable agent.',
        draft,
      })
      setLatestReview(result.review)
      return result.review
    } finally {
      setReviewing(false)
    }
  }

  if (createdAgent) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">P3 Nuwa</Badge>
              <Badge variant="outline">Draft Created</Badge>
            </div>
            <CardTitle>{createdAgent.name}</CardTitle>
            <CardDescription>
              候选 agent 已按当前 draft 创建到库中。它仍然只是受控配置资产，不会因为创建成功就自动接管队列执行。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              返回工作台
            </Link>
            <Button variant="outline" onClick={() => router.refresh()}>
              刷新 Agent 列表
            </Button>
            <Button variant="outline" onClick={() => setCreatedAgent(null)}>
              再创建一个
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary">P3 Nuwa</Badge>
          <Badge variant="outline">Agent Creator</Badge>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">/agents/new</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          先用访谈式输入生成一份候选 agent draft，再决定是直接创建，还是切到详细配置继续收紧权限、模型和工具边界。
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_320px]">
        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Nuwa Draft Wizard</CardTitle>
            <CardDescription>
              这一步只生成或确认候选配置，不会自动分配任务，也不会启动任何运行时执行。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AgentCreateWizard
              onBack={() => router.push('/')}
              onCancel={() => router.push('/')}
              onEditDetails={(draft) => setDetailDraft(draft)}
              onCreate={handleCreate}
              onDraftGenerated={() => setLatestReview(null)}
              onRequestReview={handleRequestReview}
              onResolveReview={handleResolveReview}
              creating={creating}
              reviewing={reviewing}
              resolvingReview={resolvingReview}
              latestReview={latestReview}
              requireApprovedReview
            />
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader>
            <CardTitle>Gate Notes</CardTitle>
            <CardDescription>当前这条创建向导仍受 P3 边界约束。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>1. 手动 draft 必须先有 approved review，才能创建 draft-derived agent 配置。</p>
            <p>2. 详细编辑仍复用现有 Agent builder 字段模型，不另造第二套配置协议。</p>
            <p>3. 创建成功后 review 会标记为 executed；仍不会自动入队、自动分配或启动 runner。</p>
          </CardContent>
        </Card>
      </div>

      <CreateAgentDialog
        open={detailDraft !== null}
        onOpenChange={(open) => {
          if (!open) setDetailDraft(null)
        }}
        initialDraft={detailDraft}
      />
    </div>
  )
}
