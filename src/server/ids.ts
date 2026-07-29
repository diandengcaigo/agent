import { customAlphabet } from 'nanoid'

// 12 字符，base62（字母+数字），冲突概率足够低
const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', 12)

export const newId = (prefix: string) => `${prefix}_${nano()}`
export const newAgentId = () => `ag_${nano()}`
export const newConversationId = () => `conv_${nano()}`
export const newMessageId = () => `msg_${nano()}`
export const newArtifactId = () => `art_${nano()}`
export const newWorkspaceId = () => `ws_${nano()}`
export const newRunId = () => `run_${nano()}`
export const newToolCallId = () => `call_${nano()}`
export const newToolInvocationId = () => `tinv_${nano()}`
export const newAttachmentId = () => `att_${nano()}`
export const newPendingWriteId = () => `pwr_${nano()}`
export const newPendingBashCommandId = () => `pbc_${nano()}`
export const newPendingMcpToolApprovalId = () => `pma_${nano()}`
export const newPendingQuestionId = () => `pq_${nano()}`
export const newPendingDispatchPlanId = () => `pdp_${nano()}`
export const newContextSummaryId = () => `ctx_${nano()}`
export const newDeploymentId = () => `dep_${nano()}`
export const newMcpServerId = () => `mcp_${nano()}`
export const newReviewCycleId = () => `rc_${nano()}`
export const newProjectId = () => `prj_${nano()}`
export const newProjectTaskId = () => `ptsk_${nano()}`
export const newProjectEventId = () => `pevt_${nano()}`
export const newProjectEventOutboxId = () => `pobx_${nano()}`
export const newProjectApprovalId = () => `papr_${nano()}`
export const newAgentDraftReviewId = () => `agdrv_${nano()}`
export const newProjectCheckpointId = () => `pchk_${nano()}`
export const newProjectRecoveryDecisionId = () => `prdv_${nano()}`
export const newProjectReleaseManifestId = () => `prlm_${nano()}`
export const newArtifactProvenanceId = () => `aprv_${nano()}`
export const newWorkerNodeId = () => `worker_${nano()}`
export const newWorkerLeaseId = () => `wl_${nano()}`
export const newReviewResultId = () => `rr_${nano()}`
export const newAuditEventId = () => `aev_${nano()}`
export const newGitHubConnectionId = () => `ghc_${nano()}`
export const newGitHubPrId = () => `ghpr_${nano()}`
export const newTenantId = () => `tnt_${nano()}`
export const newQuotaId = () => `qta_${nano()}`
