## Why

P3 queue-gap draft 现在已经有 proposal gate 和 fit scoring gate，但仍缺少一个真正的人类审阅边界。系统可以解释为什么需要一个候选 agent，也能阻断低适配度候选，但还不能把“这份 draft 已进入人工审阅”作为结构化事实记录下来。

## What Changes

- 为 project-scoped queue-gap draft 增加 `agent_gap_review` human gate，复用 `project_approvals`
- 新增 `POST /api/projects/[id]/agent-gaps/reviews`
- 为 `AgentDraftRecord` 增加 review approval 投影字段，页面可显示 review 状态
- 在 project event 中追加 `agent_gap.review_requested` evidence event

## Out of Scope

- `/agents/new` 的全局审批存储
- 真正创建 agent 后的自动分配或自动执行
- queue-gap proposal 的持久化草稿仓库
