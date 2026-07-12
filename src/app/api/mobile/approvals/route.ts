import { desc } from 'drizzle-orm'
import type { NextRequest } from 'next/server'

import { db, schema } from '@/db/client'
import { mobileJson, mobileOptions } from '@/server/mobile-cors'
import { requireMobileAuth } from '@/server/mobile-auth'

export const OPTIONS = mobileOptions

export async function GET(req: NextRequest) {
  const authError = requireMobileAuth(req)
  if (authError) return authError

  const [approvals, projects] = await Promise.all([
    db.query.projectApprovals.findMany({ orderBy: [desc(schema.projectApprovals.createdAt)] }),
    db.query.projects.findMany(),
  ])
  const projectNameById = new Map(projects.map((project) => [project.id, project.name]))

  return mobileJson(req, {
    approvals: approvals.map((approval) => ({
      id: approval.id,
      projectId: approval.projectId,
      projectName: projectNameById.get(approval.projectId) ?? approval.projectId,
      riskLevel: approval.riskLevel,
      title: approvalTitle(approval.request),
      affectedFiles: approvalFiles(approval.request),
      requestedBy: approvalRequestedBy(approval.request, approval.resolvedBy),
      requestedAt: approval.createdAt,
      status: approval.status === 'REQUESTED' ? 'pending' : approval.status === 'APPROVED' ? 'approved' : 'rejected',
      version: approval.version,
    })),
  })
}

function approvalTitle(request: Record<string, unknown>): string {
  const title = request.title
  if (typeof title === 'string' && title.trim()) return title.trim()
  const action = request.action
  if (typeof action === 'string' && action.trim()) return action.trim()
  return 'Project approval'
}

function approvalFiles(request: Record<string, unknown>): string[] {
  const files = request.affectedFiles
  if (!Array.isArray(files)) return []
  return files.filter((file): file is string => typeof file === 'string')
}

function approvalRequestedBy(request: Record<string, unknown>, resolvedBy: string | null): string {
  const requestedBy = request.requestedBy
  if (typeof requestedBy === 'string' && requestedBy.trim()) return requestedBy.trim()
  if (typeof resolvedBy === 'string' && resolvedBy.trim()) return resolvedBy.trim()
  return 'system'
}
