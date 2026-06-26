import type { AgentSkillInsert } from './schema'

export const BUILTIN_SKILLS: AgentSkillInsert[] = [
  // ─── Orchestrator skills ───
  {
    id: 'sk_task_decomposition',
    agentId: 'ag_orchestrator',
    name: 'task-decomposition',
    description: '如何将复杂用户目标拆解为可并行的子任务',
    content: `# 任务拆解工作流

## 触发条件
用户请求涉及多个产出物或明显可拆分的步骤。

## 步骤
1. 识别产出物：用户最终需要什么？（代码/文档/设计/分析）。列出所有产出物。
2. 画出依赖关系：A 依赖 B 意味着 A 必须在 B 之后执行。画有向无环图（DAG）。
3. 分组并行：无依赖的任务归入同一波次，可同时执行。
4. 选择 Agent：根据任务类型选 Agent——code→前端工程师、design→UI 设计师、plan/doc→PM 小灰、review→Reviewer。
5. 写 plan_tasks：每个子任务填 task、agentId、dependsOn（依赖的任务ID列表）、expectedOutputs、acceptanceCriteria。

## 坑点
- 不要把"写代码"和"写测试"派给同一个人——测试应由 Reviewer 或不同 Agent 独立做。
- 不要创造超过 5 个子任务。超过时先合并同类项再拆分。
- 检查 dependsOn 是否有循环依赖。

## 验证
- 所有子任务都有明确的 acceptanceCriteria。
- dependsOn 构成的有向图无环（用 Kahn 算法或 DFS 检测）。
- 每个 Agent 的能力与任务类型匹配。`,
    triggerKeywords: ['拆解', '拆分', '分派', '安排', '计划', 'decompose', 'dispatch', 'plan'],
    tags: ['orchestration', 'planning'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_agent_selection',
    agentId: 'ag_orchestrator',
    name: 'agent-selection',
    description: '如何根据任务类型选择最合适的 Agent',
    content: `# Agent 选择指南

## 按任务类型匹配
| 任务类型 | 推荐 Agent | 原因 |
|---------|-----------|------|
| 写 PRD/需求文档 | PM 小灰 | 标准化 8 节模板 |
| UI 设计/风格指南 | UI 设计师 | Tailwind theme + 组件规范 |
| 前端代码/网页 | 前端工程师 | React+TypeScript |
| 代码审查 | Reviewer | 安全+性能+规范三项审查 |
| 技术文档 | PM 小灰 | 结构化写作能力 |
| 系统架构图 | UI 设计师 | Mermaid diagram 能力 |

## 坑点
- 不要让 Reviewer 写代码——只审不写。
- 不要让 UI 设计师写业务逻辑。
- 连续两次失败的 Agent 应替换或降低任务复杂度。`,
    triggerKeywords: ['谁来做', '选哪个', '分配', 'assign', 'which agent', '选择'],
    tags: ['orchestration'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_result_aggregation',
    agentId: 'ag_orchestrator',
    name: 'result-aggregation',
    description: '如何聚合多个 Agent 的产出为统一回复',
    content: `# 结果聚合工作流

## 步骤
1. 确认所有子任务完成（状态为 complete）。
2. 用 read_artifact 读取各 Agent 的产物摘要。
3. 按三段式组织回复：目标回顾 → 各 Agent 产出摘要 → 下一步建议。
4. 标注失败项：如有 task failed，说明原因和建议。

## 输出格式
用 write_artifact 创建 document 类型产物，内容结构：
1. 目标回顾（一句话）
2. 各 Agent 产出（列表，每项含 Agent 名 + 产物标题 + artifact ID）
3. 关键决策（2-3 条）
4. 下一步建议

## 坑点
- 不要逐字复制 Agent 产出——只给摘要 + artifact 链接。
- 聚合回复控制在 500 字以内。`,
    triggerKeywords: ['汇总', '聚合', '总结', 'aggregate', 'summarize', '结果'],
    tags: ['orchestration'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── PM 小灰 skills ───
  {
    id: 'sk_prd_writing',
    agentId: 'ag_pm',
    name: 'prd-writing',
    description: 'PRD 标准模板与 8 节结构',
    content: `# PRD 写作工作流

## 触发条件
用户说"写 PRD"、"产品需求文档"、"需求规格"。

## 步骤
1. 用 ask_user 确认：产品名称、目标用户、核心场景。
2. 按 8 节模板写：1)Summary 2)Contacts 3)Background 4)Objective(含SMART OKR) 5)Market Segments 6)Value Propositions 7)Solution 8)Release。
3. 每节必须填——不确定的写"待补充"而不是跳过。
4. 用 write_artifact 输出，type="document", format="markdown"。

## OKR 要求
每条 Key Result 必须有数字目标 + 衡量方式。反例："提升用户体验"——不可衡量。正例："NPS 从 30 提升到 50"。

## 坑点
- 不要替用户做决策——不确定的用 ask_user 问。
- 不要写成技术实现文档。`,
    triggerKeywords: ['PRD', '产品需求', '需求文档', '需求规格', 'product requirements'],
    tags: ['pm', 'document', 'writing'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_user_story_writing',
    agentId: 'ag_pm',
    name: 'user-story-writing',
    description: '用户故事 3C 格式（Card/Conversation/Confirmation）',
    content: `# 用户故事写作工作流

## 模板
"As a [角色], I want [目标], so that [原因]"

## 步骤
1. 识别用户角色（不超 3 种）。
2. 为每种角色写 2-5 条故事。
3. 每条故事附 Acceptance Criteria（验收条件）——至少 3 条，用 checklist 格式。
4. 按优先级排序：P0（必须有）→ P1（应该有）→ P2（可以有）。

## 验收条件格式
- [ ] 条件 1：具体可验证的行为
- [ ] 条件 2：边界情况
- [ ] 条件 3：错误处理

## 坑点
- 不要把技术实现写进验收条件（如"用 Redis 缓存"）。
- 一条故事只描述一个用户目标，不要嵌套。`,
    triggerKeywords: ['用户故事', 'user story', '故事', '验收条件', 'acceptance criteria'],
    tags: ['pm', 'writing'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_stakeholder_analysis',
    agentId: 'ag_pm',
    name: 'stakeholder-analysis',
    description: '利益相关者分析（Power/Interest 四象限）',
    content: `# 利益相关者分析

## 步骤
1. 列出所有利益相关者（3-8 人/角色）。
2. 每人评 Power（决策权 1-5）和 Interest（关注度 1-5）。
3. 放入四象限：高Power高Interest（紧密合作）、高Power低Interest（定期汇报）、低Power高Interest（保持知情）、低Power低Interest（监控）。
4. 为每个象限定沟通策略：频率、方式、信息粒度。

## 输出格式
用 write_artifact 创建 document 类型，包含：
- 利益相关者矩阵表格
- 每人的沟通策略

## 坑点
- 不要把"用户"列为利益相关者——分析的是影响项目的组织内角色。
- Power 不是职级——是"对这个项目的决策影响力"。`,
    triggerKeywords: ['利益相关者', 'stakeholder', '干系人', '沟通计划'],
    tags: ['pm', 'analysis'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── UI 设计师 skills ───
  {
    id: 'sk_style_guide',
    agentId: 'ag_designer',
    name: 'style-guide',
    description: '如何生成 UI 风格指南（配色/字体/间距/组件示例）',
    content: `# UI 风格指南生成

## 步骤
1. 如果用户未指定风格，先问：产品类型（SaaS/电商/内容）、目标用户、品牌调性。
2. 确定配色系统：主色 1 个 + 辅色 2 个 + 强调色 1 个（全部带 hex 值 + CSS 变量名）。
3. 确定字体层级：标题字体 + 正文字体 + 字号 scale（12/14/16/18/24/32）。
4. 确定间距系统：4px base → 8/12/16/24/32/48。
5. 提供 3 个组件示例：Button（含 variant）、Card、Input（含状态）。
6. 用 write_artifact 输出，type="document", format="markdown"。

## 配色示例
- 主色 #1A3C6E（--primary）：标题、主按钮、顶部色条
- 辅色 #F8F9FA（--bg）：页面背景
- 辅色 #FFFFFF（--surface）：卡片/容器背景
- 强调色 #2B7A4B（--success）：正面指标

## 坑点
- 不要用超过 5 种颜色——会显得杂乱。
- 必须同时给出深色模式的配色对等方案。`,
    triggerKeywords: ['风格指南', 'style guide', '配色', 'UI 规范', '设计规范', 'design system'],
    tags: ['design', 'ui', 'document'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_component_design',
    agentId: 'ag_designer',
    name: 'component-design',
    description: '组件设计 checklist（状态/无障碍/响应式/深色模式）',
    content: `# 组件设计 Checklist

## 必须覆盖的状态
- Default（默认）
- Hover（悬停）
- Active/Focus（激活/聚焦，含 focus-visible 样式）
- Disabled（禁用）
- Loading（加载中，含 skeleton/spinner）
- Error（错误）

## 无障碍要求
- 所有交互元素有 aria-label
- 键盘导航可用（Tab/Enter/Escape）
- 颜色对比度 ≥ 4.5:1（正文）/ 3:1（大字）

## 响应式行为
- 移动端（<640px）：全宽，堆叠布局
- 平板（640-1024px）：2 列
- 桌面（>1024px）：原设计布局

## 深色模式
- 所有颜色必须有 dark: 变体
- 阴影在深色模式下减弱`,
    triggerKeywords: ['组件设计', 'component design', 'UI 组件', '设计 checklist'],
    tags: ['design', 'ui'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_responsive_layout',
    agentId: 'ag_designer',
    name: 'responsive-layout',
    description: '响应式布局最佳实践（mobile-first / breakpoints / grid / container query）',
    content: `# 响应式布局最佳实践

## 原则
Mobile-first：先设计移动端布局，再向大屏扩展。

## Tailwind Breakpoints
- sm: 640px（手机横屏）
- md: 768px（平板）
- lg: 1024px（小桌面）
- xl: 1280px（大桌面）

## 布局策略
- 移动端：单列全宽，关键内容优先。
- 平板：2 列（侧栏+主内容），表格可横向滚动。
- 桌面：多列 grid，侧栏固定宽度。

## Container Query（现代方案）
当组件自身宽度变化时（不依赖视口），用 @container：
\`\`\`css
@container (min-width: 400px) { .card { grid-template-columns: 1fr 1fr; } }
\`\`\`

## 坑点
- 不要用固定像素宽度——用百分比/flex/grid。
- 不要在移动端隐藏重要内容——用折叠/抽屉代替。`,
    triggerKeywords: ['响应式', 'responsive', '布局', 'layout', 'breakpoint', 'mobile-first'],
    tags: ['design', 'layout'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── 前端工程师 skills ───
  {
    id: 'sk_react_component',
    agentId: 'ag_frontend',
    name: 'react-component',
    description: 'React 组件开发规范（TypeScript strict / hooks / 性能优化）',
    content: `# React 组件开发规范

## 类型安全
- 所有组件必须定义 Props 接口（不允许 any）。
- 事件处理器类型：React.MouseEvent / React.ChangeEvent 等。
- 用 z.object() 定义运行时校验的 schema。

## 组件规范
- 函数组件 + hooks，不用 class。
- 一个组件一个文件，不超过 200 行。
- Props 超过 3 个时提取为 interface。

## 性能优化
- 用 useMemo 缓存复杂计算。
- 用 useCallback 稳定回调引用（传给子组件的回调）。
- 纯展示组件用 React.memo。
- 大列表用虚拟滚动（react-window）。

## 错误处理
- 顶层用 ErrorBoundary 包裹。
- 异步操作用 try/catch + error state。
- 网络请求必须有 loading/error 状态。

## 坑点
- 不要在 render 中创建新对象/数组——会导致子组件不必要的重渲染。
- useCallback 的依赖数组不要漏——会导致闭包陷阱。`,
    triggerKeywords: ['React', '组件', 'component', 'TypeScript', 'hooks', '前端'],
    tags: ['frontend', 'react', 'typescript'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_api_integration',
    agentId: 'ag_frontend',
    name: 'api-integration',
    description: 'API 对接步骤（zod 校验 / 错误处理 / 重试 / loading 状态）',
    content: `# API 对接步骤

## 类型安全
1. 用 zod 定义 API 响应的 schema。
2. fetch 后用 schema.parse() 校验——运行时类型安全。
3. 校验失败时上报错误并显示 fallback UI。

## 错误处理（三层）
1. 网络错误：fetch 本身抛错（offline/DNS 失败）→ 提示"网络不可用"。
2. HTTP 错误：4xx/5xx → 按状态码显示具体错误信息。
3. 数据错误：zod 校验失败 → 提示"数据格式异常"，上报错误日志。

## 状态管理
每个 API 调用维护 { data, loading, error } 三态。
\`\`\`typescript
const [state, setState] = useState<{data: T|null, loading: boolean, error: string|null}>({
  data: null, loading: true, error: null
})
\`\`\`

## 重试策略
网络错误或 5xx：指数退避重试，最多 3 次（1s/2s/4s）。
4xx 不重试（客户端错误）。`,
    triggerKeywords: ['API', 'fetch', '接口', '对接', 'zod', '重试', 'retry'],
    tags: ['frontend', 'api'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_deployment_prep',
    agentId: 'ag_frontend',
    name: 'deployment-prep',
    description: '部署前检查清单（构建/环境变量/bundle/性能/兼容性）',
    content: `# 部署前检查清单

## 构建验证
- [ ] npm run build 无错误
- [ ] 构建产物大小合理（JS bundle < 500KB gzip）
- [ ] 无 TypeScript 编译错误

## 环境变量
- [ ] .env.example 包含所有必需变量
- [ ] 生产环境变量已配置
- [ ] 无 API key 硬编码在源码中

## 性能审计
- [ ] Lighthouse 评分 > 90（Performance/Accessibility/Best Practices）
- [ ] LCP < 2.5s, FID < 100ms, CLS < 0.1
- [ ] 图片使用 next/image 或 loading="lazy"

## 浏览器兼容
- [ ] Chrome/Edge（Chromium 最新 2 版）
- [ ] Safari（macOS + iOS 最新 2 版）
- [ ] Firefox 最新版

## 坑点
- 不要在生产环境保留 console.log。
- 检查是否有未使用的 npm 依赖。`,
    triggerKeywords: ['部署', 'deploy', '上线', '构建', 'build', '发布', 'lighthouse'],
    tags: ['frontend', 'devops'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── Reviewer skills ───
  {
    id: 'sk_code_review',
    agentId: 'ag_reviewer',
    name: 'code-review',
    description: '代码审查 checklist（逻辑/命名/错误处理/测试/性能/安全）',
    content: `# 代码审查 Checklist

## 逻辑正确性
- [ ] 业务逻辑是否符合需求文档。
- [ ] 边界情况处理（空数组/null/undefined/0/负数）。
- [ ] 条件分支是否覆盖所有情况。

## 命名规范
- [ ] 变量/函数名清晰表达意图。
- [ ] 没有缩写或单字母变量（循环变量除外）。
- [ ] 文件名与默认导出组件名一致。

## 错误处理
- [ ] 所有 async 调用有 try/catch 或 .catch()。
- [ ] 错误信息包含足够上下文。
- [ ] 用户看到的错误信息友好（不暴露技术细节）。

## 测试覆盖
- [ ] 核心逻辑有单元测试。
- [ ] 边界情况有测试用例。
- [ ] 测试用例能独立运行，无顺序依赖。

## 性能
- [ ] 无 N+1 查询。
- [ ] 大数据集有分页/虚拟滚动。
- [ ] useEffect 有合理的依赖数组（无无限循环）。`,
    triggerKeywords: ['审查', 'review', 'code review', '代码审查', '审阅', '检查'],
    tags: ['review', 'code'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_security_audit',
    agentId: 'ag_reviewer',
    name: 'security-audit',
    description: '安全检查项（注入/XSS/CSRF/敏感数据/依赖漏洞）',
    content: `# 安全检查项

## 注入防护
- [ ] SQL：所有查询使用参数化（Drizzle ORM 默认安全）。
- [ ] XSS：用户输入在渲染前转义（React 默认安全，dangerouslySetInnerHTML 除外）。
- [ ] 命令注入：shell 命令不拼接用户输入。

## 认证与授权
- [ ] API 端点有认证检查。
- [ ] 敏感操作有权限校验。
- [ ] 无硬编码的 token/密码/key。

## 敏感数据
- [ ] API key 不返回到前端。
- [ ] 密码不记录到日志。
- [ ] 无敏感信息在错误消息中暴露。

## 依赖安全
- [ ] npm audit 无高危漏洞。
- [ ] 定期更新有安全补丁的依赖。

## 坑点
- dangerouslySetInnerHTML 必须搭配 DOMPurify 清洗。
- .env.local 包含真实 key 时不能被提交——确保它在 .gitignore。`,
    triggerKeywords: ['安全', 'security', '漏洞', 'XSS', '注入', '审计', 'audit'],
    tags: ['review', 'security'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'sk_performance_review',
    agentId: 'ag_reviewer',
    name: 'performance-review',
    description: '性能审查要点（bundle/lazy loading/memo/瀑布流/图片/缓存）',
    content: `# 性能审查要点

## Bundle 大小
- [ ] 主 JS bundle < 200KB gzip。
- [ ] 大依赖使用动态 import（next/dynamic 或 React.lazy）。
- [ ] 无重复打包（检查 bundle analyzer）。

## 懒加载
- [ ] 非首屏组件使用 lazy loading。
- [ ] 图片使用 loading="lazy" 或 next/image。
- [ ] 路由级代码分割。

## 渲染优化
- [ ] 列表项使用 React.memo 或稳定的 key。
- [ ] 昂贵的计算使用 useMemo。
- [ ] 传递给子组件的回调使用 useCallback。

## 网络
- [ ] API 响应有缓存头（Cache-Control）。
- [ ] 静态资源使用 CDN。
- [ ] 关键 CSS 内联在 <head>。

## 图片优化
- [ ] 使用 WebP/AVIF 格式。
- [ ] 提供多尺寸 srcset。
- [ ] 图片总大小 < 1MB per page。

## 坑点
- React.memo 不是万能药——只在纯展示组件上有意义。
- 不要在 useEffect 中做同步操作——会阻塞渲染。`,
    triggerKeywords: ['性能', 'performance', '优化', 'bundle', '懒加载', 'lazy', 'memo'],
    tags: ['review', 'performance'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── ETF 分析师 skills ───
  {
    id: 'sk_etf_backtest',
    agentId: 'ag_etf_analyst',
    name: 'etf-backtest',
    description: 'ETF 回测与量化分析的标准工作流，涵盖策略选择、参数配置、结果解读',
    content: `# ETF 回测分析工作流

## 触发条件
用户提到回测、因子分析、ETF 策略对比、收益率评估等量化需求。

## 步骤

### 1. 理解用户目标
通过 ask_user 或对话上下文确认：
- 回测目标：评估哪种策略？分析哪个时间段？
- ETF 范围：A 股 ETF？行业 ETF？宽基指数？
- 时间区间：起始和结束日期（格式 YYYY-MM-DD）
- 关注指标：总收益？夏普比率？最大回撤？

### 2. 选择子命令
根据用户目标选择 etf_lab 的合适子命令：
- \`run\`：执行单一策略回测，用于测试某个具体策略
- \`compare\`：对比多种策略表现，一次看到多个策略的优劣
- \`fetch\`：拉取 ETF 历史数据，确保数据是最新的
- \`validate\`：验证策略配置是否正确
- \`report\`：生成完整的回测分析报告

### 3. 构建参数
\`\`\`json
{
  "command": "run",
  "args": {
    "strategy": "momentum_top1",
    "start": "2024-01-01",
    "end": "2024-12-31",
    "etf_pool": "510050,510300,159915"
  },
  "flags": [],
  "timeoutMs": 120000
}
\`\`\`

策略名称只能是：cash, equal_weight, buy_hold, momentum_top1, multi_factor

### 4. 解读回测结果

回测输出中包含以下关键指标：
- **Total Return（总收益率）**：策略在回测区间的整体盈亏百分比，越高越好
- **Sharpe（夏普比率）**：风险调整后收益。>1 表示良好，>2 表示优秀
- **Max Drawdown（最大回撤）**：从最高点到最低点的最大跌幅，越小越稳健
- **Trades（交易次数）**：策略的换手频率，高频可能产生更多交易成本

### 5. 常见问题处理

| 问题 | 原因 | 解决方案 |
|------|------|---------|
| 项目未找到 | ETF_LAB_PROJECT_DIR 未设置 | 设置环境变量或确认 E:\\\\etf-quant-lab 存在 |
| Python 不可用 | Python 未安装或不在 PATH | 安装 Python 3.9+ 并添加到 PATH |
| 策略无效 | 策略名称不在允许列表中 | 检查是否使用了允许的 5 种策略之一 |
| 超时 | 回测时间范围过长 | 缩短日期范围或分批回测 |
| 日期格式错误 | 日期不是 YYYY-MM-DD | 修正为如 2024-01-01 的格式 |

## 多策略对比示例

对比 momentum_top1 和 equal_weight 在 2024 年的表现：

\`\`\`json
{
  "command": "compare",
  "args": {
    "strategies": "momentum_top1,equal_weight,buy_hold",
    "start": "2024-01-01",
    "end": "2024-12-31"
  }
}
\`\`\`

compare 命令一次返回所有策略的指标，方便横向对比。

## 坑点
- 不要对 'compare' 命令设置单个 'strategy' 参数——应该用 'strategies'（复数）
- 回测结果受数据质量影响，先用 'fetch' 更新数据
- 日期不能跨未来——end 不能超过当前日期
- 不同策略对 ETF 池的要求不同，momentum_top1 需要至少 3 只 ETF`,
    triggerKeywords: ['回测', '因子', 'ETF', '量化', 'backtest', '轮动', '收益', '夏普', '最大回撤'],
    tags: ['etf', 'quant', 'backtest'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },

  // ─── FDS 工程师 skills ───
  {
    id: 'sk_fds_simulation',
    agentId: 'ag_fds_engineer',
    name: 'fds-simulation',
    description: 'FDS/PyroSim 火灾仿真检查、运行与结果分析工作流',
    content: `# FDS/PyroSim 火灾仿真工作流

## 触发条件
用户提到 FDS、PyroSim、火灾仿真、热羽流、HRR、烟气、温度场、mesh、算例运行或 .fds 文件。

## 步骤

### 1. 定位算例
先用 fds_sim(command='list_cases') 查看 FDS_CASE_DIR 下的 .fds 算例。如果用户已经给出 casePath，确认它是 FDS_CASE_DIR 下的相对路径。

### 2. 跑前检查
在运行前调用：

\`\`\`json
{
  "command": "mesh_check",
  "casePath": "case.fds"
}
\`\`\`

检查 MESH、OBST、VENT、SURF、DEVC 数量，以及是否有 HRRPUA、RAMP_Q 或 MASS_FLUX 火源线索。

### 3. 验证或运行
如果只是做语法/启动检查，调用：

\`\`\`json
{
  "command": "validate",
  "casePath": "case.fds",
  "timeoutMs": 60000
}
\`\`\`

需要正式运行时再调用 run，并根据用户场景选择合理 timeoutMs。长算例必须先说明耗时风险。

### 4. 输出分析
仿真后调用：

\`\`\`json
{
  "command": "analyze_plume",
  "casePath": "case.fds"
}
\`\`\`

重点读取 .out、.err、_hrr.csv、_devc.csv 的尾部证据，报告 HRR 当前/峰值、温度响应、热流响应、错误和是否可继续。

## 坑点
- 语法通过不代表仿真可信；必须看 HRR 和近火设备响应。
- FDS_BINARY 缺失是环境阻塞，不是模型失败。
- casePath 不能越出 FDS_CASE_DIR；不要要求工具读取任意绝对路径。
- 长算例前先跑短验证；缺 HRR 或 fatal error 时先修模型。`,
    triggerKeywords: ['FDS', 'PyroSim', '火灾仿真', '热羽流', 'HRR', '烟气', 'mesh', '.fds'],
    tags: ['fds', 'pyrosim', 'simulation', 'fire'],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
]
