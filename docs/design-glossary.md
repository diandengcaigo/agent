# AgentHub 前端设计中/英文术语对照表

> 维护前端组件、CSS 类、设计模式的中英对照关系。
> 本表帮助 AI 和开发者在不同语境中使用一致的术语。

## 布局

| 中文 | English | CSS / 组件 | 说明 |
|------|---------|-----------|------|
| 工作区框架 | WorkspaceFrame | `workspace-frame.tsx` | 主容器，含辉光/网格/光晕动效 |
| 侧栏 | Sidebar | `sidebar.tsx` | 左侧导航，`w-72`/`w-14` 可收起 |
| 聊天面板 | ChatPanel | `chat-panel.tsx` | 主内容区的消息列表+输入 |
| 文件浏览器 | FileExplorerPanel | `file-explorer-panel.tsx` | 右侧文件树 |
| 产物预览 | ArtifactPreviewPanel | `artifact-preview-panel.tsx` | 右侧产物预览/编辑 |
| 操作台壳 | OpsFrame | `ops-frame.tsx` | Management/PAAC 页的底层容器 |
| 控制台壳 | ConsolePageShell | `console-page-shell.tsx` | Management/PAAC/Audit 的指标+导航壳 |
| 页面加载态 | PageLoadState | `page-load-state.tsx` | 带 GSAP 入场的页面加载容器 |

## 导航

| 中文 | English | CSS / 组件 | 说明 |
|------|---------|-----------|------|
| Tab 按钮 | TabButton | `sidebar.tsx` 局部 | 侧栏 对话/产物库/Agents/分析 切换 |
| 导航链接 | jumpLinks | `console-page-shell.tsx` | 页面内锚点跳转 |
| 操作按钮 | action buttons | `console-page-shell.tsx` | 页面间导航（Back to AgentHub 等） |
| 斜杠命令菜单 | SlashCommandMenu | `slash-command-menu.tsx` | 输入 `/` 弹出的命令浮层 |

## 面板

| 中文 | English | CSS 类 | 说明 |
|------|---------|--------|------|
| 强面板 | surface-panel-strong | `.surface-panel-strong` | 最高层级，含 blur + box-shadow |
| 标准面板 | surface-panel | `.surface-panel` | 通用标准，hover 上移 2px |
| 柔面板 | surface-panel-soft | `.surface-panel-soft` | 最柔和，hover 上移 1px |
| 面板 | Panel | `management/page.tsx` 局部 | 可折叠内容面板（v3.12+） |

## 表单控件

| 中文 | English | CSS 类 | 说明 |
|------|---------|--------|------|
| 控件输入框 | control-field | `.control-field` | `h-9 rounded-xl` 标准输入 |
| 控件小输入框 | control-field-sm | `.control-field-sm` | 略小，`px-2` 紧凑版 |
| 控件文本域 | control-area | `.control-area` | `min-h-20` 多行文本 |
| 控件等宽文本域 | control-area-mono | `.control-area-mono` | 等宽字体版 |

## 状态指示

| 中文 | English | 颜色 | 说明 |
|------|---------|------|------|
| 流转状态 | Stream status | 绿/琥珀 | `emerald-500` = Live, `amber-500` = Idle |
| 连接状态 | Connection badge | 蓝/红 | `primary` = 已连接, `destructive` = 断开 |
| 活跃项 | Active item | 蓝 | `border-primary/30 bg-primary/5` |
| 置顶项 | Pinned item | 琥珀 | `bg-amber-50/40` + 琥珀左栏 |
| 未读数 | Unread badge | 红 | `bg-red-500` 圆形 |

## 动效

| 中文 | English | 技术 | 说明 |
|------|---------|------|------|
| GSAP 入场 | GSAP entrance | `useGSAP` | 组件首次渲染的淡入上移动画 |
| hover 微交互 | Hover micro-interaction | `hover:-translate-y-0.5` | 通用 hover 上移 |
| 弹性动画 | Back.out easing | `back.out(1.6)` | 活跃项选中弹性动画 |
| 收起展开过渡 | Collapse transition | `max-h + opacity duration-200` | 面板折叠动画 |
| 旋转箭头 | Chevron rotation | `-rotate-90` | 折叠状态箭头旋转 |

## 响应式断点

| 范围 | 断点 | 行为 |
|------|------|------|
| < 768px | `max-md` | Sidebar 全屏抽屉；FileExplorer/ArtifactPreview full overlay |
| 768-1280px | `md` ~ `xl` | Sidebar 自动收起 w-14；FileExplorer 右侧 overlay |
| 1280-1536px | `xl` ~ `2xl` | Sidebar w-72；FileExplorer/ArtifactPreview 并排 |
| > 1536px | `2xl` | 容器扩展至 `max-w-[1920px]` 或 `max-w-screen-2xl` |

## 图标

| 用途 | Icon | 组件 |
|------|------|------|
| 聊天/对话 | MessageSquare | sidebar TabButton |
| 产物库 | Layers | sidebar TabButton |
| Agent | Bot | sidebar TabButton |
| 分析 | BarChart3 | sidebar TabButton |
| 审计 | ClipboardList | sidebar / chat-panel |
| 管理 | Settings2 | sidebar |
| 文件 | Folder/FolderTree | file-explorer / chat-panel |
| 新建 | Plus | sidebar |
| 关闭 | X | 各面板 header |
| 置顶 | Pin/PinOff | sidebar conversation item |
| 归档 | Archive | sidebar conversation item |
| 重命名 | Pencil | sidebar conversation item |
| 删除 | Trash2 | sidebar conversation item |
