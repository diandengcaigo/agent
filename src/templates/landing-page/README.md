# Landing Page 项目模板

## 模板名称
`landing-page` — 营销落地页模板

## 用途
该模板用于快速生成一个现代化的营销落地页，包含英雄区域、功能特性展示、CTA 按钮、页脚等模块。适用于产品推广、活动宣传和品牌展示场景。

## 目录结构
```
landing-page/
├── index.tsx         # 页面入口
├── components/
│   ├── Hero.tsx       # 英雄区域（标题、副标题、CTA）
│   ├── Features.tsx   # 功能特性展示区
│   ├── Footer.tsx     # 页脚
│   └── Navbar.tsx     # 导航栏
├── styles/
│   └── globals.css    # 全局样式
└── config.ts          # 页面配置（文案、链接等）
```

## 快速开始
1. 将该模板复制到目标项目目录
2. 编辑 `config.ts` 修改页面文案和链接
3. 安装依赖: `npm install`
4. 启动开发服务器: `npm run dev`

## 生成的 Artifact 类型
- **类型**: Web 页面（React + TypeScript）
- **输出格式**: 完整的 React 单页代码
- **响应式设计**: 适配桌面端和移动端
- **可配置**: 通过 `config.ts` 轻松修改所有内容
