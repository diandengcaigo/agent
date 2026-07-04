# PAAC Low-risk Tool Slice

更新时间：2026-06-28

## 目标

把 PAAC 的低风险工具边界固定下来，明确哪些工具可以自动派发，哪些工具必须保留受控门禁。

## 当前实现

- [`src/server/paac-tool-slice.ts`](../src/server/paac-tool-slice.ts) 定义低风险与受控工具切片。
- [`src/server/paac-tool-slice-gate.ts`](../src/server/paac-tool-slice-gate.ts) 提供门禁摘要。
- [`src/app/api/paac/tool-slice/route.ts`](../src/app/api/paac/tool-slice/route.ts) 暴露切片数据。
- [`src/app/api/paac/tool-slice-gate/route.ts`](../src/app/api/paac/tool-slice-gate/route.ts) 暴露门禁数据。
- [`/management/paac`](/management/paac) 展示操作台和门禁卡片。

## 操作口径

### 允许自动派发

- `read_artifact`
- `read_attachment`
- `fs_list`
- `fs_read`
- `plan_tasks`
- `report_task_status`
- `report_task_result`
- `ask_user`

### 需要受控门禁

- `fs_write`
- `bash`
- `deploy_artifact`
- `deploy_workspace`
- `etf_lab`
- `fds_sim`

## 门禁解释

| 检查 | 通过条件 | 失败含义 |
|---|---|---|
| 自动派发白名单 | 所有低风险工具都保持 `autoDispatchEligible=true` | 读 / 报 / 问答 / 计划边界被污染 |
| 受控工具清单 | 写入、shell、发布、仿真都仍是受控项 | 高影响动作被错误放进低风险桶 |
| 分类分布 | 低风险与受控工具分布可见 | 工具分类不再一眼可审 |
| 管理页展示 | `/management/paac` 可直接看到切片和门禁 | 操作台与代码态脱节 |

## 操作步骤

1. 打开 [`/management/paac`](/management/paac)。
2. 查看 `Low-risk tool slice` 卡片。
3. 确认低风险工具和受控工具的列表一致。
4. 查看 `tool slice gate` 的检查结果。
5. 如果任何写入 / shell / 发布工具误进低风险区，立即回到 `src/server/paac-tool-slice.ts` 调整。

## 验收模板

- [ ] `/api/paac/tool-slice` 可返回切片 JSON。
- [ ] `/api/paac/tool-slice-gate` 可返回门禁 JSON。
- [ ] `/management/paac` 能同时看到低风险工具和受控工具。
- [ ] 低风险工具仍然只覆盖读、报、问答和计划类动作。
- [ ] 写入、shell、发布和仿真保持受控。

## 结论

当前切片已经够用，但仍应作为门禁页持续复核，避免工具扩展时把高风险动作误并入自动派发面。
