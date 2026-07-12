# Support Severity and Escalation

## Severity

- Sev-1: release-blocking customer outage
- Sev-2: major customer workflow broken with workaround
- Sev-3: partial degradation or docs gap
- Sev-4: minor issue or enhancement request

## Escalation

1. Confirm reproduction.
2. Attach logs, screenshots, and bundle evidence.
3. Assign a release owner.
4. Decide whether the fix belongs in `v7.0.1`, `v7.0.2`, or a later train.

## Response rules

- Do not mix maintenance fixes with new V8 scope.
- Do not close a Sev-1 without a verified follow-up check.
- Keep a customer-facing summary for every Sev-1 and Sev-2 issue.
