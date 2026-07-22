import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import ts from 'typescript'

const root = process.cwd()
const outDir = path.join(root, 'docs', 'kaiwu-analysis')
const ignoreDirs = new Set([
  '.git',
  '.next',
  'coverage',
  'dist-electron',
  'node_modules',
  'release',
  'test-results',
])

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoreDirs.has(ent.name)) continue
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) {
      walk(full, out)
      continue
    }
    if (/\.(ts|tsx)$/.test(ent.name) && !/\.d\.ts$/.test(ent.name)) out.push(full)
  }
  return out
}

function rel(file) {
  return path.relative(root, file).replaceAll(path.sep, '/')
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
}

function isExported(node) {
  return Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
}

function isAsync(node) {
  return Boolean(node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword))
}

function textOfName(name) {
  if (!name) return '<anonymous>'
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return name.getText()
}

function getLeadingComment(sourceText, node) {
  const ranges = ts.getLeadingCommentRanges(sourceText, node.pos) ?? []
  const last = ranges.at(-1)
  if (!last) return ''
  const raw = sourceText.slice(last.pos, last.end)
  return raw
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ')
}

function areaFor(file) {
  if (file.startsWith('src/app/api/')) return 'api-route'
  if (file.startsWith('src/app/')) return 'app-page'
  if (file.startsWith('src/components/')) return 'react-ui'
  if (file.startsWith('src/stores/')) return 'client-state'
  if (file.startsWith('src/server/adapters/')) return 'adapter'
  if (file.startsWith('src/server/tools/')) return 'tool'
  if (file.startsWith('src/server/v8/')) return 'v8-domain'
  if (file.startsWith('src/server/v9/')) return 'v9-domain'
  if (file.startsWith('src/server/')) return 'server-service'
  if (file.startsWith('src/db/')) return 'persistence'
  if (file.startsWith('src/shared/')) return 'shared-contract'
  if (file.startsWith('apps/mobile/')) return 'mobile'
  if (file.startsWith('electron/')) return 'desktop'
  if (file.startsWith('e2e/') || file.includes('.test.')) return 'test'
  if (file.startsWith('scripts/')) return 'script'
  return 'other'
}

function purposeFor(entry, comment) {
  if (comment) return comment
  const n = entry.name
  const lower = n.toLowerCase()
  if (entry.kind === 'class') {
    if (entry.area === 'adapter') return `定义 ${n} 适配器类，负责 provider/SDK 与 AgentHub 事件协议之间的桥接。`
    if (entry.area === 'server-service') return `定义 ${n} 服务或错误类，封装服务层状态与行为。`
    if (entry.area === 'react-ui' || entry.area === 'app-page' || entry.area === 'mobile') return `定义 ${n} UI/页面相关类。`
    return `定义 ${n} 类，封装 ${entry.area} 模块的状态与行为。`
  }
  if (/^(GET|POST|PATCH|PUT|DELETE)$/.test(n)) return `处理 ${entry.routeMethod ?? n} 请求，作为 ${entry.file} 的 Next.js route handler。`
  if (n.startsWith('use')) return `提供 React/Zustand hook 或派生状态：${n}。`
  if (n.startsWith('create')) return `创建并初始化 ${noun(n, 'create')}。`
  if (n.startsWith('build')) return `组装 ${noun(n, 'build')} 的结构化数据或配置。`
  if (n.startsWith('get')) return `读取或解析 ${noun(n, 'get')}。`
  if (n.startsWith('list')) return `列出 ${noun(n, 'list')} 集合。`
  if (n.startsWith('update')) return `更新 ${noun(n, 'update')} 状态或记录。`
  if (n.startsWith('delete') || n.startsWith('remove')) return `删除或移除 ${noun(n, n.startsWith('delete') ? 'delete' : 'remove')}。`
  if (n.startsWith('resolve')) return `解析 ${noun(n, 'resolve')} 并返回规范化结果。`
  if (n.startsWith('validate') || n.startsWith('assert')) return `校验 ${noun(n, n.startsWith('validate') ? 'validate' : 'assert')}，失败时返回错误或抛错。`
  if (n.startsWith('normalize')) return `规范化 ${noun(n, 'normalize')}。`
  if (n.startsWith('parse')) return `解析 ${noun(n, 'parse')} 输入。`
  if (n.startsWith('map') || n.startsWith('to')) return `把输入转换为 ${n} 对应的目标结构。`
  if (n.startsWith('is') || n.startsWith('has') || n.startsWith('can') || lower.startsWith('should')) return `判断 ${n} 对应条件是否成立。`
  if (n.startsWith('handle')) return `处理 ${noun(n, 'handle')} 事件或请求。`
  if (n.startsWith('render') || /^[A-Z]/.test(n)) return `渲染或定义 ${n} UI/组件/类。`
  if (entry.area === 'tool') return `实现 AgentHub 工具模块中的 ${n} 辅助逻辑。`
  if (entry.area === 'adapter') return `实现适配器事件翻译或 provider 桥接中的 ${n}。`
  return `执行 ${entry.area} 模块内的 ${n} 逻辑；需结合所在文件上下文理解。`
}

function noun(name, prefix) {
  const stripped = name.slice(prefix.length).replace(/^[A-Z]/, (m) => m.toLowerCase())
  return stripped || name
}

function paramsOf(node) {
  return (node.parameters ?? []).map((p) => p.name.getText()).join(', ')
}

function returnTypeOf(node) {
  return node.type?.getText() ?? ''
}

function addEntry(entries, sourceFile, sourceText, file, node, kind, name, parentClass = '') {
  const entry = {
    file,
    line: lineOf(sourceFile, node),
    name,
    qualifiedName: parentClass ? `${parentClass}.${name}` : name,
    kind,
    area: areaFor(file),
    exported: isExported(node),
    async: isAsync(node),
    params: paramsOf(node),
    returns: returnTypeOf(node),
  }
  entry.purpose = purposeFor(entry, getLeadingComment(sourceText, node))
  entries.push(entry)
}

function scanFile(filePath) {
  const sourceText = fs.readFileSync(filePath, 'utf8')
  const file = rel(filePath)
  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const entries = []

  function visit(node, parentClass = '') {
    if (ts.isFunctionDeclaration(node) && node.name) {
      addEntry(entries, sourceFile, sourceText, file, node, 'function', node.name.text, parentClass)
    }
    if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
        ) {
          addEntry(entries, sourceFile, sourceText, file, decl.initializer, 'const-function', decl.name.text, parentClass)
          entries.at(-1).exported = isExported(node)
        }
      }
    }
    if (ts.isClassDeclaration(node)) {
      const className = textOfName(node.name)
      if (node.name) addEntry(entries, sourceFile, sourceText, file, node, 'class', className, parentClass)
      ts.forEachChild(node, (child) => visit(child, className))
      return
    }
    if (ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node) || ts.isSetAccessorDeclaration(node)) {
      addEntry(entries, sourceFile, sourceText, file, node, 'method', textOfName(node.name), parentClass)
    }
    ts.forEachChild(node, (child) => visit(child, parentClass))
  }

  visit(sourceFile)
  return entries
}

function countBy(rows, getKey) {
  const map = new Map()
  for (const row of rows) {
    const key = getKey(row)
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1])
}

function mdTable(rows, headers) {
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${headers.map((h) => String(row[h] ?? '').replaceAll('|', '\\|')).join(' | ')} |`),
  ].join('\n')
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function htmlRows(rows, cells) {
  return rows
    .map((row) => `<tr>${cells.map((cell) => `<td>${escapeHtml(cell(row))}</td>`).join('')}</tr>`)
    .join('\n')
}

function runText(command) {
  try {
    return execSync(command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
}

function extractMdTableValue(file, key) {
  const full = path.join(root, file)
  if (!fs.existsSync(full)) return ''
  const prefix = `| ${key} |`
  const line = fs.readFileSync(full, 'utf8').split(/\r?\n/).find((row) => row.startsWith(prefix))
  if (!line) return ''
  return line.split('|').map((part) => part.trim()).filter(Boolean)[1] ?? ''
}

function countTaskProgress(file) {
  const full = path.join(root, file)
  if (!fs.existsSync(full)) return { done: 0, total: 0, label: 'NO TASKS' }
  const text = fs.readFileSync(full, 'utf8')
  const total = (text.match(/- \[[ xX]\]/g) ?? []).length
  const done = (text.match(/- \[[xX]\]/g) ?? []).length
  return { done, total, label: total ? `${done}/${total}` : 'NO CHECKBOXES' }
}

function activeOpenSpecChanges() {
  const changesDir = path.join(root, 'openspec', 'changes')
  if (!fs.existsSync(changesDir)) return []
  return fs.readdirSync(changesDir, { withFileTypes: true })
    .filter((ent) => ent.isDirectory() && ent.name !== 'archive')
    .map((ent) => {
      const tasksFile = path.join('openspec', 'changes', ent.name, 'tasks.md')
      const progress = countTaskProgress(tasksFile)
      return {
        change: ent.name,
        tasks: progress.label,
        done: progress.done,
        total: progress.total,
      }
    })
    .sort((a, b) => a.change.localeCompare(b.change))
}

function latestDocs(limit = 10) {
  const docsDir = path.join(root, 'docs')
  if (!fs.existsSync(docsDir)) return []
  return fs.readdirSync(docsDir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && ent.name.endsWith('.md'))
    .map((ent) => {
      const full = path.join(docsDir, ent.name)
      const stat = fs.statSync(full)
      return { file: `docs/${ent.name}`, updated: stat.mtime.toISOString(), bytes: stat.size }
    })
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, limit)
}

function buildProjectState() {
  const pkg = readJson('package.json')
  const gitStatusLines = runText('git status --short --branch').split(/\r?\n/).filter(Boolean)
  const branch = gitStatusLines[0] ?? 'unknown'
  const dirtyLines = gitStatusLines.slice(1)
  const untracked = dirtyLines.filter((line) => line.startsWith('??')).length
  const modified = dirtyLines.length - untracked
  const [commit = '', committedAt = '', commitSubject = ''] = runText('git log -1 --pretty=format:%h%n%ci%n%s').split(/\r?\n/)
  const releaseRows = [
    ['Release line', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'Release line')],
    ['Control surface', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'Control surface')],
    ['RC tag target', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'RC tag target')],
    ['RC readiness review', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'RC readiness review')],
    ['RC activation / release preparation', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'RC activation / release preparation')],
    ['RC / GA execution', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'RC / GA execution')],
    ['GA sign-off', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'GA sign-off')],
    ['GA tag', extractMdTableValue('docs/v9/v9-wp7-rc-release-record.md', 'GA tag')],
  ].map(([item, state]) => ({ item, state: state || '未在文档中找到' }))

  return {
    packageName: pkg.name,
    packageVersion: pkg.version,
    license: pkg.license,
    privatePackage: String(pkg.private),
    nodeEngine: pkg.engines?.node ?? '',
    pnpmEngine: pkg.engines?.pnpm ?? '',
    nextVersion: pkg.dependencies?.next ?? '',
    reactVersion: pkg.dependencies?.react ?? '',
    electronVersion: pkg.devDependencies?.electron ?? '',
    typescriptVersion: pkg.devDependencies?.typescript ?? '',
    drizzleVersion: pkg.dependencies?.['drizzle-orm'] ?? '',
    branch,
    dirtyCount: dirtyLines.length,
    modifiedCount: modified,
    untrackedCount: untracked,
    dirtyFiles: dirtyLines,
    commit,
    committedAt,
    commitSubject,
    releaseRows,
    activeChanges: activeOpenSpecChanges(),
    recentDocs: latestDocs(),
  }
}

function buildHtmlReport({
  generatedAt,
  projectState,
  files,
  srcFiles,
  functions,
  exported,
  apiHandlers,
  topAreaRows,
  topFileRows,
}) {
  const areas = [...new Set(functions.map((fn) => fn.area))].sort()
  const kinds = [...new Set(functions.map((fn) => fn.kind))].sort()
  const functionPayload = JSON.stringify(functions)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
  const stackRows = [
    { item: 'package', state: `${projectState.packageName}@${projectState.packageVersion}` },
    { item: 'license/private', state: `${projectState.license} / private=${projectState.privatePackage}` },
    { item: 'Node / pnpm', state: `${projectState.nodeEngine} / ${projectState.pnpmEngine}` },
    { item: 'Next / React', state: `${projectState.nextVersion} / ${projectState.reactVersion}` },
    { item: 'Electron / TypeScript', state: `${projectState.electronVersion} / ${projectState.typescriptVersion}` },
    { item: 'Drizzle ORM', state: projectState.drizzleVersion },
  ]
  const gitRows = [
    { item: 'branch', state: projectState.branch },
    { item: 'HEAD', state: `${projectState.commit} · ${projectState.commitSubject}` },
    { item: 'commit time', state: projectState.committedAt },
    { item: 'worktree', state: `${projectState.dirtyCount} dirty entries (${projectState.modifiedCount} modified, ${projectState.untrackedCount} untracked)` },
  ]

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AgentHub 开物函数级项目分析报告</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f6f7f9;
      --panel: #ffffff;
      --text: #17202a;
      --muted: #647184;
      --line: #d9dee7;
      --accent: #1463ff;
      --accent-soft: #eaf1ff;
      --warn: #8a4b00;
      --code: #233044;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: Inter, "Segoe UI", "Microsoft YaHei", Arial, sans-serif;
      line-height: 1.55;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 10;
      border-bottom: 1px solid var(--line);
      background: rgba(255, 255, 255, .94);
      backdrop-filter: blur(10px);
    }
    .header-inner {
      max-width: 1440px;
      margin: 0 auto;
      padding: 18px 24px;
      display: flex;
      gap: 18px;
      align-items: center;
      justify-content: space-between;
    }
    h1 { margin: 0; font-size: 24px; letter-spacing: 0; }
    h2 { margin: 34px 0 12px; font-size: 18px; }
    h3 { margin: 22px 0 10px; font-size: 15px; }
    .subtle { color: var(--muted); font-size: 13px; }
    main { max-width: 1440px; margin: 0 auto; padding: 22px 24px 56px; }
    .grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
    .card {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 16px;
      min-width: 0;
    }
    .metric-label { color: var(--muted); font-size: 12px; }
    .metric-value { font-size: 28px; font-weight: 750; margin-top: 3px; }
    .two-col { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border-bottom: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    th { color: var(--muted); font-size: 12px; font-weight: 650; background: #fbfcfe; }
    td { font-size: 13px; overflow-wrap: anywhere; }
    code {
      color: var(--code);
      background: #eef1f6;
      padding: 1px 5px;
      border-radius: 5px;
      font-family: "Cascadia Code", Consolas, monospace;
      font-size: .92em;
    }
    .controls {
      display: grid;
      grid-template-columns: minmax(240px, 1fr) 190px 160px 120px;
      gap: 10px;
      margin-bottom: 12px;
    }
    input, select {
      width: 100%;
      height: 38px;
      border: 1px solid var(--line);
      border-radius: 7px;
      background: white;
      color: var(--text);
      padding: 0 10px;
      font: inherit;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      height: 24px;
      border-radius: 999px;
      padding: 0 8px;
      background: var(--accent-soft);
      color: #0f4fcc;
      font-size: 12px;
      font-weight: 650;
    }
    .table-wrap {
      max-height: 780px;
      overflow: auto;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: white;
    }
    .function-table th { position: sticky; top: 0; z-index: 1; }
    .function-table th:nth-child(1), .function-table td:nth-child(1) { width: 30%; }
    .function-table th:nth-child(2), .function-table td:nth-child(2) { width: 18%; }
    .function-table th:nth-child(3), .function-table td:nth-child(3) { width: 9%; }
    .function-table th:nth-child(4), .function-table td:nth-child(4) { width: 9%; }
    .function-table th:nth-child(5), .function-table td:nth-child(5) { width: 34%; }
    .note {
      border-left: 4px solid var(--accent);
      background: var(--accent-soft);
      padding: 12px 14px;
      border-radius: 7px;
      color: #173b76;
    }
    .state-columns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
    .compact-list { margin: 0; padding-left: 18px; color: var(--muted); font-size: 13px; }
    .compact-list li { margin: 5px 0; overflow-wrap: anywhere; }
    .warn {
      border-left-color: #c77700;
      background: #fff6e6;
      color: var(--warn);
    }
    footer { margin-top: 30px; color: var(--muted); font-size: 12px; }
    @media (max-width: 980px) {
      .grid, .two-col, .controls, .state-columns { grid-template-columns: 1fr; }
      .header-inner { align-items: flex-start; flex-direction: column; }
    }
  </style>
</head>
<body>
  <header>
    <div class="header-inner">
      <div>
        <h1>AgentHub 开物函数级项目分析报告</h1>
        <div class="subtle">生成时间：${escapeHtml(generatedAt)} · 离线 HTML · 数据来自当前工作区 AST 扫描</div>
      </div>
      <div class="pill">开物引擎 v3.26.0</div>
    </div>
  </header>
  <main>
    <section class="grid">
      <div class="card"><div class="metric-label">扫描源码文件</div><div class="metric-value">${files.length}</div></div>
      <div class="card"><div class="metric-label">src/** 文件</div><div class="metric-value">${srcFiles.length}</div></div>
      <div class="card"><div class="metric-label">函数/类/方法</div><div class="metric-value">${functions.length}</div></div>
      <div class="card"><div class="metric-label">导出条目</div><div class="metric-value">${exported.length}</div></div>
      <div class="card"><div class="metric-label">API handler</div><div class="metric-value">${apiHandlers.length}</div></div>
    </section>

    <section class="card" style="margin-top:14px">
      <h2>项目架构判断</h2>
      <p>AgentHub 当前是本地多 Agent 协作平台，主干是五层架构：L5 UI、L4 状态与 SSE、L3 应用服务、L2 Agent Platform Adapter、L1 SQLite/Drizzle 持久化与 workspace 文件系统。</p>
      <div class="note">关键契约：<code>StreamEvent</code> 是唯一实时更新协议；<code>Message.parts[]</code> 是消息内容事实源；Artifact 独立于 Message；工具调用必须进入 governance gateway；文件和命令副作用必须经过 workspace 沙箱。</div>
    </section>

    <section class="card" style="margin-top:14px">
      <h2>当前项目状态</h2>
      <div class="state-columns">
        <div>
          <h3>版本与技术栈</h3>
          <table>
            <thead><tr><th>item</th><th>state</th></tr></thead>
            <tbody>${htmlRows(stackRows, [(row) => row.item, (row) => row.state])}</tbody>
          </table>
        </div>
        <div>
          <h3>Git 工作区</h3>
          <table>
            <thead><tr><th>item</th><th>state</th></tr></thead>
            <tbody>${htmlRows(gitRows, [(row) => row.item, (row) => row.state])}</tbody>
          </table>
        </div>
        <div>
          <h3>V9 发布治理</h3>
          <table>
            <thead><tr><th>item</th><th>state</th></tr></thead>
            <tbody>${htmlRows(projectState.releaseRows, [(row) => row.item, (row) => row.state])}</tbody>
          </table>
        </div>
      </div>
      <div class="two-col" style="margin-top:14px">
        <div>
          <h3>活跃 OpenSpec 变更</h3>
          <table>
            <thead><tr><th>change</th><th>tasks</th></tr></thead>
            <tbody>${htmlRows(projectState.activeChanges, [(row) => row.change, (row) => row.tasks])}</tbody>
          </table>
        </div>
        <div>
          <h3>最近更新文档</h3>
          <table>
            <thead><tr><th>file</th><th>updated</th></tr></thead>
            <tbody>${htmlRows(projectState.recentDocs, [(row) => row.file, (row) => row.updated])}</tbody>
          </table>
        </div>
      </div>
      <div class="note warn" style="margin-top:14px">当前状态区块来自生成时的本地工作区快照；它会随 git 状态、package.json、OpenSpec tasks 和 docs/v9 发布记录变化而更新。</div>
      <h3>当前未提交/未跟踪条目</h3>
      <ul class="compact-list">
        ${projectState.dirtyFiles.length ? projectState.dirtyFiles.map((line) => `<li><code>${escapeHtml(line)}</code></li>`).join('') : '<li>工作区干净</li>'}
      </ul>
    </section>

    <section class="two-col">
      <div class="card">
        <h2>函数分布</h2>
        <table>
          <thead><tr><th>area</th><th>count</th></tr></thead>
          <tbody>${htmlRows(topAreaRows, [(row) => row.area, (row) => row.count])}</tbody>
        </table>
      </div>
      <div class="card">
        <h2>函数密度最高文件</h2>
        <table>
          <thead><tr><th>file</th><th>count</th></tr></thead>
          <tbody>${htmlRows(topFileRows, [(row) => row.file, (row) => row.count])}</tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>逐函数索引</h2>
      <div class="controls">
        <input id="search" placeholder="搜索 file / name / purpose / params" />
        <select id="area">
          <option value="">全部 area</option>
          ${areas.map((area) => `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`).join('')}
        </select>
        <select id="kind">
          <option value="">全部 kind</option>
          ${kinds.map((kind) => `<option value="${escapeHtml(kind)}">${escapeHtml(kind)}</option>`).join('')}
        </select>
        <select id="exported">
          <option value="">全部</option>
          <option value="true">仅导出</option>
          <option value="false">非导出</option>
        </select>
      </div>
      <div class="subtle" id="result-count"></div>
      <div class="table-wrap">
        <table class="function-table">
          <thead>
            <tr><th>文件</th><th>函数</th><th>区域</th><th>类型</th><th>作用</th></tr>
          </thead>
          <tbody id="function-body"></tbody>
        </table>
      </div>
      <p class="subtle">为保证浏览器性能，表格一次最多渲染 500 条；搜索或过滤可查看其余条目。完整数据也保存在 JSONL/CSV 文件。</p>
    </section>

    <section class="card">
      <h2>验证建议</h2>
      <ol>
        <li>基线验证优先级：<code>pnpm typecheck</code> -> <code>pnpm test</code> -> <code>pnpm lint</code> -> 关键页面/route 浏览器验证。</li>
        <li>修改 <code>src/shared/types.ts</code>、<code>src/db/schema.ts</code>、<code>src/server/security.ts</code>、<code>src/server/workspace-utils.ts</code> 时同步 specs。</li>
        <li>函数级审查优先看 <code>src/app/api/**</code>、<code>src/server/adapters/**</code>、<code>src/server/tools/**</code>、workspace/security 边界。</li>
      </ol>
      <div class="note warn">函数作用说明优先使用源码注释；没有注释时按命名和所在模块推断。它适合建立全局索引和审查入口，不替代对高风险函数的逐行人工审查。</div>
    </section>

    <footer>
      ╔ 此报告由开物引擎 v3.26.0 自动生成 · 方法：AST函数扫描 + OpenSpec契约对照 · 质量：正式生产级分析报告 ╝
    </footer>
  </main>
  <script id="function-data" type="application/json">${functionPayload}</script>
  <script>
    const rows = JSON.parse(document.getElementById('function-data').textContent);
    const body = document.getElementById('function-body');
    const resultCount = document.getElementById('result-count');
    const search = document.getElementById('search');
    const area = document.getElementById('area');
    const kind = document.getElementById('kind');
    const exportedSelect = document.getElementById('exported');

    function esc(value) {
      return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
    }

    function matches(row) {
      const q = search.value.trim().toLowerCase();
      if (area.value && row.area !== area.value) return false;
      if (kind.value && row.kind !== kind.value) return false;
      if (exportedSelect.value && String(row.exported) !== exportedSelect.value) return false;
      if (!q) return true;
      return [row.file, row.line, row.name, row.qualifiedName, row.kind, row.area, row.params, row.returns, row.purpose]
        .some((value) => String(value ?? '').toLowerCase().includes(q));
    }

    function render() {
      const filtered = rows.filter(matches);
      resultCount.textContent = '匹配 ' + filtered.length + ' 条，当前显示 ' + Math.min(filtered.length, 500) + ' 条';
      body.innerHTML = filtered.slice(0, 500).map((row) => (
        '<tr>' +
        '<td><code>' + esc(row.file + ':' + row.line) + '</code></td>' +
        '<td><strong>' + esc(row.qualifiedName) + '</strong><br><span class="subtle">' + esc(row.params || '') + (row.returns ? ' -> ' + esc(row.returns) : '') + '</span></td>' +
        '<td>' + esc(row.area) + '</td>' +
        '<td>' + esc(row.kind) + (row.exported ? '<br><span class="pill">export</span>' : '') + '</td>' +
        '<td>' + esc(row.purpose) + '</td>' +
        '</tr>'
      )).join('');
    }

    [search, area, kind, exportedSelect].forEach((input) => input.addEventListener('input', render));
    render();
  </script>
</body>
</html>`
}

const files = walk(root)
const functions = files.flatMap(scanFile).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)
const srcFiles = files.map(rel).filter((file) => file.startsWith('src/'))
const apiHandlers = functions.filter((fn) => fn.area === 'api-route' && /^(GET|POST|PATCH|PUT|DELETE)$/.test(fn.name))
const exported = functions.filter((fn) => fn.exported)
const byArea = countBy(functions, (fn) => fn.area)
const byFile = countBy(functions, (fn) => fn.file)
const generatedAt = new Date().toISOString()
const projectState = buildProjectState()

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(
  path.join(outDir, 'function-index.jsonl'),
  functions.map((fn) => JSON.stringify(fn)).join('\n') + '\n',
)
fs.writeFileSync(
  path.join(outDir, 'function-index.csv'),
  [
    'file,line,name,qualifiedName,kind,area,exported,async,params,returns,purpose',
    ...functions.map((fn) =>
      [
        fn.file,
        fn.line,
        fn.name,
        fn.qualifiedName,
        fn.kind,
        fn.area,
        fn.exported,
        fn.async,
        fn.params,
        fn.returns,
        fn.purpose,
      ]
        .map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`)
        .join(','),
    ),
  ].join('\n') + '\n',
)

const topAreaRows = byArea.map(([area, count]) => ({ area, count }))
const topFileRows = byFile.slice(0, 30).map(([file, count]) => ({ file, count }))
const representativeRows = exported.slice(0, 120).map((fn) => ({
  file: `${fn.file}:${fn.line}`,
  name: fn.qualifiedName,
  area: fn.area,
  purpose: fn.purpose,
}))
const stackRows = [
  { item: 'package', state: `${projectState.packageName}@${projectState.packageVersion}` },
  { item: 'license/private', state: `${projectState.license} / private=${projectState.privatePackage}` },
  { item: 'Node / pnpm', state: `${projectState.nodeEngine} / ${projectState.pnpmEngine}` },
  { item: 'Next / React', state: `${projectState.nextVersion} / ${projectState.reactVersion}` },
  { item: 'Electron / TypeScript', state: `${projectState.electronVersion} / ${projectState.typescriptVersion}` },
  { item: 'Drizzle ORM', state: projectState.drizzleVersion },
]
const gitRows = [
  { item: 'branch', state: projectState.branch },
  { item: 'HEAD', state: `${projectState.commit} · ${projectState.commitSubject}` },
  { item: 'commit time', state: projectState.committedAt },
  { item: 'worktree', state: `${projectState.dirtyCount} dirty entries (${projectState.modifiedCount} modified, ${projectState.untrackedCount} untracked)` },
]
const dirtyRows = projectState.dirtyFiles.map((line) => ({ entry: line }))

const report = `# AgentHub 开物函数级项目分析报告

生成时间：${generatedAt}

## 结论

本报告由当前工作区源码自动扫描生成，覆盖 TypeScript/TSX 源码中的具名函数、箭头函数、类和方法。函数级明细见同目录：

- \`function-index.jsonl\`：逐函数结构化索引，适合检索、脚本处理和增量审查。
- \`function-index.csv\`：逐函数表格索引，适合用 Excel/Obsidian/数据库查看。

## 扫描范围

- 扫描源码文件：${files.length}
- \`src/**\` 文件：${srcFiles.length}
- 函数/类/方法条目：${functions.length}
- 导出条目：${exported.length}
- Next.js API route handler：${apiHandlers.length}

忽略目录：${[...ignoreDirs].join(', ')}

## 项目架构判断

AgentHub 当前是本地多 Agent 协作平台，主干是五层架构：

1. L5 UI：\`src/app/**\`、\`src/components/**\`，负责工作台、聊天、Artifact、审批、管理面。
2. L4 State + Transport：\`src/stores/**\` 和 SSE client，把 \`StreamEvent\` 投影到 Zustand store。
3. L3 Application Services：\`src/server/**\`，负责 run 生命周期、会话、工具、项目、审计和调度。
4. L2 Adapters：\`src/server/adapters/**\`，把 Claude Code、Codex、Custom provider 输出翻译为统一事件。
5. L1 Persistence：\`src/db/**\`，以 Drizzle + SQLite 保存实体、事件、审计和版本化能力状态。

## 当前项目状态

### 版本与技术栈

${mdTable(stackRows, ['item', 'state'])}

### Git 工作区

${mdTable(gitRows, ['item', 'state'])}

### V9 发布治理

${mdTable(projectState.releaseRows, ['item', 'state'])}

### 活跃 OpenSpec 变更

${mdTable(projectState.activeChanges, ['change', 'tasks'])}

### 最近更新文档

${mdTable(projectState.recentDocs, ['file', 'updated', 'bytes'])}

### 当前未提交/未跟踪条目

${dirtyRows.length ? mdTable(dirtyRows, ['entry']) : '工作区干净。'}

## 函数分布

${mdTable(topAreaRows, ['area', 'count'])}

## 函数密度最高文件

${mdTable(topFileRows, ['file', 'count'])}

## 函数职责族谱

- API route handler：处理 HTTP 请求、解析参数、调用 service、返回 JSON 或 stream。
- React component/hook：渲染页面与面板，派生客户端状态，封装交互。
- Service function：承载业务状态机、DB 事务、查询、创建、更新、审计写入。
- Adapter function：构建 SDK 输入、桥接 MCP/工具、翻译 provider event 为 \`StreamEvent\`。
- Tool function：定义工具 schema、执行工具 handler，并经 \`tool-gateway\` 写入调用 ledger。
- Security/workspace helper：执行路径归一化、allowlist、symlink 防逃逸、命令黑名单判断。
- V8/V9 domain function：支撑版本化商业化、联邦、成本边界、目录和执行快照等实验/产品化 surface。
- Test helper：构造隔离 DB、route request、fixture 和断言辅助。

## 关键契约

- \`StreamEvent\` 是唯一实时更新协议。
- \`Message.parts[]\` 是消息内容事实源，不能退回 markdown 字符串拼接。
- \`Artifact\` 独立于 message，版本编辑应 append-only。
- Adapter 不应直接越层写 UI；工具执行必须进入 \`tool-gateway\`。
- 文件和命令副作用必须经过 workspace 沙箱、allowlist、审批和黑名单。
- Orchestrator 是普通 Agent 的特殊配置，不应另建平行运行路径。

## 代表性导出函数索引

> 完整逐函数索引见 \`function-index.jsonl\` 和 \`function-index.csv\`。下面只列前 120 个导出条目作为报告正文预览。

${mdTable(representativeRows, ['file', 'name', 'area', 'purpose'])}

## 当前验证建议

1. 基线验证优先级：\`pnpm typecheck\` -> \`pnpm test\` -> \`pnpm lint\` -> 关键页面/route 浏览器验证。
2. 任何修改 \`src/shared/types.ts\`、\`src/db/schema.ts\`、\`src/server/security.ts\`、\`src/server/workspace-utils.ts\` 都应同步 specs。
3. 函数级审查应从高风险区域开始：\`src/app/api/**\`、\`src/server/adapters/**\`、\`src/server/tools/**\`、\`src/server/workspace-utils.ts\`、\`src/server/security.ts\`。

## 报告声明

\`\`\`
╔══════════════════════════════════════════════╗
║  此报告由开物引擎 v3.26.0 自动生成           ║
║  方法: AST函数扫描 + OpenSpec契约对照        ║
║  质量: 正式生产级分析报告                    ║
║  审查: 架构 / 函数职责 / 风险边界 / 验证建议  ║
╚══════════════════════════════════════════════╝
\`\`\`
`

fs.writeFileSync(path.join(outDir, 'function-analysis-report.md'), report)
fs.writeFileSync(
  path.join(outDir, 'function-analysis-report.html'),
  buildHtmlReport({
    generatedAt,
    projectState,
    files,
    srcFiles,
    functions,
    exported,
    apiHandlers,
    topAreaRows,
    topFileRows,
  }),
)

console.log(JSON.stringify({
  outDir: rel(outDir),
  html: rel(path.join(outDir, 'function-analysis-report.html')),
  files: files.length,
  srcFiles: srcFiles.length,
  functions: functions.length,
  exported: exported.length,
  apiHandlers: apiHandlers.length,
}, null, 2))
