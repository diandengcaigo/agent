# Authorization and Policy Boundaries: OpenFGA and OPA

## Boundary rule

- Use OpenFGA for relationship authorization.
- Use OPA for policy and risk decisions.

## AgentHub mapping

- OpenFGA controls who can access what.
- OPA controls whether an action is allowed by policy.
- Application code should not scatter ad hoc permission branching.

## Constraint

Policy and authorization must remain explainable and auditable.
