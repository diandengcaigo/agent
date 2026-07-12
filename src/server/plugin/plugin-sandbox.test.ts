import { afterEach, describe, expect, it, vi } from 'vitest'

import { toolRegistry } from '@/server/tools/registry'

import { RiskLevel } from './plugin-manifest'
import { PluginSandbox } from './plugin-sandbox'

const fakeTool = {
  name: 'echo',
  description: 'echo',
  parameters: {},
  handler: vi.fn(async () => ({ ok: true as const, value: 'ok' })),
}

describe('plugin sandbox', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('rejects high-risk tools when no approval callback is configured', async () => {
    const sandbox = new PluginSandbox({
      getPlugin: () => ({
        manifest: {
          name: '@agenthub/git',
          version: '0.1.0',
          description: 'git plugin',
          author: 'agenthub',
          permissions: ['bash', 'network'],
          riskLevel: RiskLevel.High,
          entrypoint: 'plugin.ts',
        },
        registeredAt: new Date().toISOString(),
        active: true,
      }),
    } as never)

    const result = await sandbox.executeToolCall('@agenthub/git', 'bash', {})

    expect(result.success).toBe(false)
    expect(result.reason).toContain('requires an approval callback')
  })

  it('executes low-risk tools through the registry', async () => {
    const sandbox = new PluginSandbox({
      getPlugin: () => ({
        manifest: {
          name: '@agenthub/web-fetch',
          version: '0.1.0',
          description: 'fetch plugin',
          author: 'agenthub',
          permissions: ['network'],
          riskLevel: RiskLevel.Low,
          entrypoint: 'plugin.ts',
        },
        registeredAt: new Date().toISOString(),
        active: true,
      }),
    } as never)

    const toolSpy = vi.spyOn(toolRegistry, 'get').mockReturnValue(fakeTool as never)

    const result = await sandbox.executeToolCall('@agenthub/web-fetch', 'echo', {})

    expect(toolSpy).toHaveBeenCalledWith('echo')
    expect(fakeTool.handler).toHaveBeenCalled()
    expect(result).toEqual({ success: true, data: 'ok' })
  })
})
