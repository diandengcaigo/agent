// Electron dev 总入口：
// - 确保 Node 侧 better-sqlite3 ABI 可用
// - 选择一个空闲端口启动 Next dev
// - 启动 electron:tsc:watch
// - 等 Next dev 和 dist-electron/main.js 都就绪后再拉起 Electron
//
// 这样 Electron dev 不再依赖固定的 3000 端口，也不依赖系统 PATH 里的 electron 命令。

import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next')
const electronCli = path.join(rootDir, 'node_modules', 'electron', 'cli.js')
const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc')
const distMain = path.join(rootDir, 'dist-electron', 'main.js')

async function main() {
  await runNodeScript(path.join(rootDir, 'scripts', 'ensure-node-sqlite.mjs'))

  const port = await findFreePort(3000, 3099)
  const nextUrl = `http://127.0.0.1:${port}`

  const tscWatch = spawn(process.execPath, [tscBin, '-w', '-p', 'electron/tsconfig.json', '--preserveWatchOutput'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: false,
  })
  const nextDev = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port) },
    shell: false,
  })

  let electronChild = null

  const shutdown = async (code = 0) => {
    if (electronChild && !electronChild.killed) electronChild.kill()
    if (nextDev && !nextDev.killed) nextDev.kill()
    if (tscWatch && !tscWatch.killed) tscWatch.kill()
    process.exit(code)
  }

  process.on('SIGINT', () => void shutdown(0))
  process.on('SIGTERM', () => void shutdown(0))

  const [nextCode] = await Promise.race([
    waitForHttp(nextUrl).then(() => [null, null]),
    onceExit(nextDev).then(([code, signal]) => [code, signal]),
    onceExit(tscWatch).then(([code, signal]) => [code, signal]),
  ])

  if (nextCode !== null) {
    await shutdown(nextCode ?? 1)
    return
  }

  await waitForFile(distMain)

  electronChild = spawn(process.execPath, [electronCli, 'dist-electron/main.js'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      AGENTHUB_DEV: '1',
      AGENTHUB_DEV_URL: nextUrl,
    },
    shell: false,
  })

  const [code, signal] = await onceExit(electronChild)
  if (signal) {
    await shutdown(0)
    return
  }
  await shutdown(code ?? 0)
}

function runNodeScript(scriptPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: false,
    })
    child.on('exit', (code, signal) => {
      if (signal) {
        reject(new Error(`node ${path.relative(rootDir, scriptPath)} terminated by signal ${signal}`))
        return
      }
      if ((code ?? 0) !== 0) {
        reject(new Error(`node ${path.relative(rootDir, scriptPath)} exited with code ${code ?? 0}`))
        return
      }
      resolve()
    })
    child.on('error', reject)
  })
}

function waitForFile(filePath, timeoutMs = 60_000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()
    const tick = async () => {
      try {
        await access(filePath)
        resolve()
        return
      } catch {}

      if (Date.now() - startedAt > timeoutMs) {
        reject(new Error(`Timed out waiting for ${filePath}`))
        return
      }
      setTimeout(tick, 250)
    }
    void tick()
  })
}

function waitForHttp(url, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()
    const tick = () => {
      const socket = net.connect({ host: '127.0.0.1', port: Number(new URL(url).port) }, () => {
        socket.end()
        resolve()
      })
      socket.on('error', () => {
        socket.destroy()
        if (Date.now() - startedAt > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`))
          return
        }
        setTimeout(tick, 250)
      })
    }
    tick()
  })
}

function onceExit(child) {
  return new Promise((resolve) => {
    child.on('exit', (code, signal) => {
      resolve([code, signal])
    })
  })
}

async function findFreePort(startPort, endPort) {
  for (let port = startPort; port <= endPort; port += 1) {
    if (await isPortFree(port)) return port
  }
  throw new Error(`No free port found between ${startPort} and ${endPort}`)
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.unref()
    server.once('error', () => resolve(false))
    server.listen({ host: '127.0.0.1', port }, () => {
      server.close(() => resolve(true))
    })
  })
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})
