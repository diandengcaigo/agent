/**
 * 模板注册表
 * 集中管理所有可复用的项目模板
 */

export interface Template {
  /** 模板唯一标识 */
  name: string;
  /** 模板描述 */
  description: string;
  /** 默认任务列表（生成该模板时需要完成的任务） */
  defaultTasks: string[];
  /** 模板路径（相对于 src/templates/） */
  path: string;
}

/**
 * 所有可用模板的注册表
 */
export const templateRegistry: Template[] = [
  {
    name: 'todo-app',
    description: '功能完整的待办事项应用，支持任务增删改查、状态管理、本地持久化',
    path: 'todo-app',
    defaultTasks: [
      '创建 TodoList 主组件',
      '实现 TodoItem 单个待办项组件',
      '实现 AddTodo 添加待办表单组件',
      '实现状态管理与本地存储逻辑',
      '添加样式与响应式布局',
    ],
  },
  {
    name: 'landing-page',
    description: '现代化营销落地页，包含英雄区域、功能特性、CTA、导航栏和页脚',
    path: 'landing-page',
    defaultTasks: [
      '创建 Hero 英雄区域组件',
      '创建 Features 功能特性展示组件',
      '创建 Navbar 导航栏组件',
      '创建 Footer 页脚组件',
      '配置页面文案与链接',
      '添加全局样式与响应式布局',
    ],
  },
  {
    name: 'crud-dashboard',
    description: 'CRUD 数据管理面板，含列表/表单/详情/删除功能',
    path: 'crud-dashboard',
    defaultTasks: [
      '创建数据列表页面，支持分页与搜索过滤',
      '创建新增/编辑表单页面，含字段验证',
      '创建数据详情展示页面',
      '实现删除确认对话框与软删除逻辑',
      '添加加载状态、空状态与错误处理',
      '集成后端 API 调用与数据刷新机制',
    ],
  },
  {
    name: 'data-report',
    description: '数据报告页面，含图表/表格/摘要统计展示',
    path: 'data-report',
    defaultTasks: [
      '创建摘要统计卡片组件(KPI 指标)',
      '创建数据表格组件，支持排序与筛选',
      '创建图表组件(折线图/柱状图/饼图)',
      '实现数据筛选与日期范围选择器',
      '添加导出功能(CSV/图片)',
      '配置响应式布局与自适应渲染',
    ],
  },
];

/**
 * 根据模板名称获取模板信息
 */
export function getTemplate(name: string): Template | undefined {
  return templateRegistry.find((t) => t.name === name);
}

/**
 * 获取所有模板名称列表
 */
export function getTemplateNames(): string[] {
  return templateRegistry.map((t) => t.name);
}
