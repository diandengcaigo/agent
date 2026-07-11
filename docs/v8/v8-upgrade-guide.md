# AgentHub V8 Upgrade Guide

## Scope

Upgrade guidance for moving from the V7 maintenance surface onto V8 discovery and later GA.

## Steps

1. Review the V8 evidence gate.
2. Keep V8 features off by default.
3. Enable only the discovery surfaces needed for the pilot environment.
4. Validate `/v8` and the selected docs.
5. Capture the results in the V8 release record.

## Rollback

1. Turn any V8 preview flags back off.
2. Confirm the control center still renders.
3. Keep the record and docs untouched as evidence.
