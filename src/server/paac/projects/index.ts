/**
 * PAAC Projects — project service re-exports.
 */
export {
  ProjectServiceError,
  listProjects,
  getProject,
  createProject,
  updateProject,
  transitionProject,
} from '../../project-service'
export type {
  ProjectStatus,
  CreateProjectInput,
  UpdateProjectInput,
  TransitionProjectInput,
} from '../../project-service'
