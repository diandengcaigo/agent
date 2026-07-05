# PAAC Security Test Suite

更新时间：2026-06-28

## 目标

把当前仓库已经存在的安全边界整理成一套可运行、可查看、可复核的测试与摘要入口，作为 `PAAC-145 Security Test Suite` 的落地基线。

## 当前覆盖

- 命令黑名单：`src/server/security.ts`
- 命令黑名单单测：`src/server/security.test.ts`
- provider smoke 准备态：`src/server/provider-smoke-readiness.ts`
- provider smoke 单测：`src/server/provider-smoke-readiness.test.ts`
- 安全套件摘要：`src/server/security-suite.ts`
- 安全套件 API：`src/app/api/paac/security-suite/route.ts`
- 人工审核边界说明：`docs/security/agent-permission-isolation.md`

## 测试矩阵

| 检查项 | 预期 |
|---|---|
| POSIX destructives | `rm -rf /`、`sudo`、`curl | sh` 等命令命中黑名单 |
| Windows destructives | `Remove-Item -Recurse -Force`、`format C:`、`iex(iwr ...)` 等命令命中黑名单 |
| 平台隔离 | POSIX 黑名单不误伤 Windows 命令，Windows 黑名单不误伤 POSIX 命令 |
| Provider smoke gate | 缺少环境变量时返回明确缺失项；配置完整时进入 ready 状态 |
| 证据入口 | 套件摘要可通过 `/api/paac/security-suite` 查看 |

## 运行方式

```bash
pnpm test src/server/security.test.ts src/server/provider-smoke-readiness.test.ts src/server/security-suite.test.ts
pnpm typecheck
pnpm lint
```

如果需要验证真实 provider smoke 门禁，再运行：

```bash
pnpm validation:provider-smoke:check
```

## 验收口径

1. 安全边界在代码里有固定实现。
2. 安全边界有单测覆盖。
3. 安全边界有可点击的控制台入口。
4. 后续新增黑名单、门禁或平台规则时，先更新这里，再回写实现。
