export interface ConsoleHealthSummary {
  totalProjects: number
  runningTasks: number
  pendingApprovals: number
  activeWorkers: number
  idleWorkers: number
  offlineWorkers: number
  totalWorkers: number
  uptime: number
}

export interface ConsoleActivityItem {
  id: string
  type: 'run' | 'approval' | 'deploy' | 'error' | 'review' | 'created' | 'updated' | 'deleted' | 'approved' | 'rejected' | 'executed' | 'expired' | 'completed' | 'failed'
  message: string
  timestamp: number
  projectName?: string
}

export interface ConsoleDashboardSnapshot {
  health: ConsoleHealthSummary
  activities: ConsoleActivityItem[]
}

