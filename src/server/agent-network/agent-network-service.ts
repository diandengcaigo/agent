/**
 * AgentNetworkService — V6 POC Sprint 1
 *
 * Agent Network: registers, discovers, and delegates tasks between agents.
 * Maintains delegation chains for auditability.
 */

// ─── Types ───────────────────────────────────────────────

export interface Capability {
  name: string
  version: string
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  permissions: string[]
}

export interface AgentProfile {
  id: string
  name: string
  capabilities: Capability[]
  status: 'online' | 'offline' | 'busy' | 'error'
  trustLevel: 'untrusted' | 'low' | 'medium' | 'high'
  metadata?: Record<string, unknown>
}

export interface DelegationRecord {
  taskId: string
  fromAgentId: string
  toAgentId: string
  timestamp: number
  reason?: string
}

// ─── Service ─────────────────────────────────────────────

export class AgentNetworkService {
  private agents: Map<string, AgentProfile> = new Map()
  private delegations: Map<string, DelegationRecord[]> = new Map()
  private nextAgentId = 1

  /**
   * Register a new agent with name, capabilities, and profile details.
   * Returns the registered agent's profile with a generated id.
   */
  registerAgent(
    name: string,
    capabilities: Capability[],
    profile?: Partial<Omit<AgentProfile, 'id' | 'name' | 'capabilities'>>,
  ): AgentProfile {
    const id = `agent-${this.nextAgentId++}`
    const agent: AgentProfile = {
      id,
      name,
      capabilities,
      status: profile?.status ?? 'online',
      trustLevel: profile?.trustLevel ?? 'low',
      metadata: profile?.metadata,
    }
    this.agents.set(id, agent)
    return agent
  }

  /**
   * Find agents that have the specified capability.
   * Performs a case-insensitive match on capability name.
   */
  findAgentsByCapability(capability: string): AgentProfile[] {
    const q = capability.toLowerCase()
    const results: AgentProfile[] = []
    for (const agent of Array.from(this.agents.values())) {
      const hasCap = agent.capabilities.some(
        (c) => c.name.toLowerCase() === q,
      )
      if (hasCap) {
        results.push(agent)
      }
    }
    return results
  }

  /**
   * Delegate a task from one agent to another.
   * Records the delegation for audit trail.
   * Throws if either agent is not registered.
   */
  delegateTask(
    taskId: string,
    fromAgentId: string,
    toAgentId: string,
    reason?: string,
  ): DelegationRecord {
    const fromAgent = this.agents.get(fromAgentId)
    if (!fromAgent) {
      throw new Error(`Agent not found: ${fromAgentId}`)
    }
    const toAgent = this.agents.get(toAgentId)
    if (!toAgent) {
      throw new Error(`Agent not found: ${toAgentId}`)
    }

    const record: DelegationRecord = {
      taskId,
      fromAgentId,
      toAgentId,
      timestamp: Date.now(),
      reason,
    }

    const chain = this.delegations.get(taskId) ?? []
    chain.push(record)
    this.delegations.set(taskId, chain)

    return record
  }

  /**
   * Get the full delegation chain for a task, ordered by timestamp.
   * Returns an empty array if no delegations exist for the task.
   */
  getDelegationChain(taskId: string): DelegationRecord[] {
    return this.delegations.get(taskId) ?? []
  }

  /**
   * Get an agent's profile by id.
   */
  getAgent(agentId: string): AgentProfile | undefined {
    return this.agents.get(agentId)
  }

  /**
   * List all registered agents.
   */
  listAgents(): AgentProfile[] {
    return Array.from(this.agents.values())
  }

  /**
   * Update an agent's status.
   */
  updateAgentStatus(
    agentId: string,
    status: AgentProfile['status'],
  ): boolean {
    const agent = this.agents.get(agentId)
    if (!agent) return false
    agent.status = status
    return true
  }
}

export default AgentNetworkService
