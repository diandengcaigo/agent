# PAAC Runtime Extension PRs

更新时间：2026-06-28

## 目标

把 `PAAC-157..166` 的 runtime 扩展收束成可追踪的 PR / 任务目录，避免 runtime 侧再出现散落式实现。

`PAAC-157` 先固定 runtime port boundary、gate 和 evidence；其余 adapter / gateway / benchmark 仍按独立 PR 继续推进。

## PR 目录

| PR | 内容 | 当前状态 |
|---|---|---|
| PAAC-157 | Agent Runtime Port + Operator Guide | done |
| PAAC-158 | LangGraph Adapter 标准化 | done |
| PAAC-159 | OpenAI Agents SDK Adapter | done |
| PAAC-160 | A2A Runtime Gateway | done |
| PAAC-161 | CrewAI Contract Spike | done |
| PAAC-162 | AgentScope Contract Spike | done |
| PAAC-163 | MetaGPT Team Template | done |
| PAAC-164 | Dify/Flowise Provider Adapter | done |
| PAAC-165 | LlamaIndex Retrieval Adapter | done |
| PAAC-166 | Runtime Benchmark 与最终 BOM | done |

## 验收标准

- runtime provider catalog 已经可查询。
- `PAAC-157` 已有 boundary / gate / evidence / operator 四件套。
- `PAAC-158` 已有 boundary / gate / evidence 三件套。
- `PAAC-159` 已有 boundary / gate / evidence 三件套。
- `PAAC-160` 已有 boundary / gate / evidence 三件套。
- `PAAC-161` 已有 boundary / gate / evidence 三件套。
- `PAAC-162` 已有 boundary / gate / evidence 三件套。
- `PAAC-163` 已有 boundary / gate / evidence 三件套。
- `PAAC-164` 已有 boundary / gate / evidence 三件套。
- `PAAC-165` 已有 boundary / gate / evidence 三件套。
- `PAAC-166` 已有 boundary / gate / evidence 三件套。
- 各 runtime 扩展以独立 PR / 文档推进，不回写到领域核心。
- 最终 BOM 和 benchmark 路径明确。
