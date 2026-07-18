import { beforeEach, describe, expect, it, vi } from 'vitest'

const service = vi.hoisted(() => ({
  listProjectReviewQueue: vi.fn(),
}))

vi.mock('@/server/project-review-service', () => service)

import { ReviewQueueItemSchema } from '@/shared/roadmap-domain-contracts'

import { GET } from './route'

describe('/api/projects/[id]/review-queue', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists contracted review queue items', async () => {
    service.listProjectReviewQueue.mockResolvedValue([
      {
        id: 'rr_1',
        projectId: 'prj_1',
        taskId: 'ptsk_1',
        taskTitle: 'Review task',
        taskStatus: 'REVIEW_REQUIRED',
        status: 'pending',
        risk: 'medium',
        changedFiles: ['src/example.ts'],
        diffSummary: 'Diff',
        riskNotes: null,
        testResultArtifactId: 'artifact_1',
        artifactIds: ['artifact_1'],
        pendingApprovalIds: [],
        evidence: [{ kind: 'artifact', id: 'artifact_1' }],
        createdAt: 1,
        decidedAt: null,
        decidedBy: null,
      },
    ])

    const response = await GET(new Request('http://localhost/api/projects/prj_1/review-queue'), {
      params: Promise.resolve({ id: 'prj_1' }),
    })

    expect(response.status).toBe(200)
    expect(service.listProjectReviewQueue).toHaveBeenCalledWith('prj_1')
    const body = await response.json()
    expect(ReviewQueueItemSchema.parse(body.reviewQueue[0])).toMatchObject({
      id: 'rr_1',
      taskStatus: 'REVIEW_REQUIRED',
      artifactIds: ['artifact_1'],
    })
  })
})
