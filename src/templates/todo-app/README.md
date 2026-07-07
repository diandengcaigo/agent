# Todo App 项目模板

## 模板名称
`todo-app` — 功能完整的待办事项应用模板

## 用途
该模板用于快速生成一个功能完整的 Todo 应用，包含任务增删改查、状态管理和本地持久化。适用于演示、教学、以及作为 Agent 生成 Web 应用的起点模板。

## 目录结构
```
todo-app/
├── index.ts          # 应用入口
├── types.ts          # 类型定义
├── components/
│   ├── TodoList.tsx   # 待办事项列表组件
│   ├── TodoItem.tsx   # 单个待办项组件
│   └── AddTodo.tsx    # 添加待办表单组件
├── store.ts           # 状态管理（基于 React hooks）
└── utils.ts           # 工具函数（本地存储等）
```

## 快速开始
1. 将该模板复制到目标项目目录
2. 安装依赖: `npm install`
3. 启动开发服务器: `npm run dev`
4. 访问 `http://localhost:3000`

## 生成的 Artifact 类型
- **类型**: Web 应用（React + TypeScript）
- **输出格式**: 完整的 React 单页应用代码
- **数据持久化**: localStorage 本地存储
- **样式方案**: CSS Modules / Tailwind CSS（可选）
