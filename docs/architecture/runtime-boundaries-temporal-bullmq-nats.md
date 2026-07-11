# Runtime Boundaries: Temporal, BullMQ, and NATS

## Boundary rule

- Use Temporal for long-running workflows, human approvals, compensation, and replay.
- Use BullMQ for short-lived asynchronous jobs.
- Use NATS JetStream for durable cross-service and federated event propagation.

## AgentHub mapping

- Workflow orchestration belongs in the durable workflow layer.
- Notifications, exports, and short tasks stay in the lightweight queue layer.
- Cross-domain events should be replayable and observable.

## Constraint

Do not reimplement these primitives inside AgentHub.
