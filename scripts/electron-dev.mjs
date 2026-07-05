// 跨平台启动 Electron 主进程的 dev 入口。
// 由 electron-dev-launch.mjs 先准备好 AGENTHUB_DEV_URL，再走本地 pnpm exec，
// 避免依赖系统 PATH 里的 electron 命令。
// 详见 Spec 12 §7.2。

import { spawn } from 'node:child_process'

const pnpmExecutable = process.env.npm_execpath ? process.execPath : 'pnpm'
const pnpmArgs = process.env.npm_execpath
  ? [process.env.npm_execpath, 'exec', 'electron', 'dist-electron/main.js']
  : ['exec', 'electron', 'dist-electron/main.js']

const child = spawn(pnpmExecutable, pnpmArgs, {
  stdio: 'inherit',
  env: { ...process.env, AGENTHUB_DEV: '1' },
  shell: false,
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.exit(0)
  } else {
    process.exit(code ?? 0)
  }
})
