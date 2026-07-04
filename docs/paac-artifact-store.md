# PAAC Artifact Store

更新时间：2026-06-28

## 目的

把当前仓库里的 artifact 存储、版本、预览、导出和删除能力统一收口，避免产物能力只散落在组件和路由里而没有一张可验收的操作页。

## 当前状态

- `artifacts` 表已存在，产物按会话、类型、版本和父版本链存储。
- `ArtifactLibrary` 提供全局产物库浏览、搜索、版本切换和删除。
- `ArtifactPreviewPanel` 提供预览、对比、编辑后提交新版本、导出下载。
- `/api/artifacts`、`/api/artifacts/:id`、`/api/artifacts/:id/versions`、`/api/artifacts/:id/export` 已形成完整接口面。
- `/api/paac/artifact-store-gate` 提供统一门禁摘要，方便在 `/management/paac` 里验收。

## 主入口

| 入口 | 作用 |
|---|---|
| [`/management/paac`](/management/paac) | 查看 Artifact Store 门禁、版本样本和操作入口。 |
| [`/`](../src/app/page.tsx) | 主工作台里的全局产物库与预览面板。 |
| [`/api/artifacts`](../src/app/api/artifacts/route.ts) | 产物列表接口。 |
| [`/api/artifacts/:id`](../src/app/api/artifacts/[id]/route.ts) | 产物详情 / 删除接口。 |
| [`/api/artifacts/:id/versions`](../src/app/api/artifacts/[id]/versions/route.ts) | 版本链与新版本提交接口。 |
| [`/api/artifacts/:id/export`](../src/app/api/artifacts/[id]/export/route.ts) | 导出接口。 |
| [`/api/paac/artifact-store-gate`](../src/app/api/paac/artifact-store-gate/route.ts) | Artifact Store 统一门禁。 |

## 验收口径

1. 产物列表可读。
2. 版本链可追踪。
3. 预览、导出、删除入口可用。
4. 产物库和预览面板在主工作台可见。
5. 门禁页能直接读出当前样本的类型分布和版本链状态。

## 结论

当前仓库的 Artifact Store 已经从“散点能力”收口为“可用的产物操作面”。`PAAC-127` 在本轮补完后，进入已收口状态。
