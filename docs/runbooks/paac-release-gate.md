# PAAC Release Gate Runbook

更新时间：2026-06-28

## 目的

把当前 PAAC 的发布门禁收束为一套固定检查：验收、dossier、runbook、证据和总账是否一致。

## 检查顺序

1. 打开 [`src/app/management/paac/page.tsx`](../../src/app/management/paac/page.tsx)。
2. 打开 [`docs/paac-gap-registry.md`](../paac-gap-registry.md)。
3. 打开 [`docs/paac-control-evidence.md`](../paac-control-evidence.md)。
4. 在 [`/management/paac`](/management/paac) 跑 acceptance 和 dossier。
5. 确认 [`docs/paac-freeze-baseline.md`](../paac-freeze-baseline.md) 仍然成立。

## 发布前命令

```powershell
pnpm typecheck
pnpm lint
pnpm test
```

需要时再补：

```powershell
pnpm validation:provider-smoke:check
```

## 证据

- [`docs/validation/native-multi-agent-v1-acceptance.md`](../validation/native-multi-agent-v1-acceptance.md)
- [`docs/validation/native-multi-agent-v1-release-summary.md`](../validation/native-multi-agent-v1-release-summary.md)
- [`docs/paac-control-evidence.md`](../paac-control-evidence.md)
