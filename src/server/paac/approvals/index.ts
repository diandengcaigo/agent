/**
 * PAAC Approvals — approval service re-exports.
 */
export {
  PaacApprovalServiceError,
  listProjectApprovals,
  getProjectApproval,
  createProjectApproval,
  resolveProjectApproval,
} from '../../paac-approval-service'
export type {
  ProjectApprovalStatus,
  ProjectApprovalRiskLevel,
  CreateProjectApprovalInput,
  ResolveProjectApprovalInput,
} from '../../paac-approval-service'
