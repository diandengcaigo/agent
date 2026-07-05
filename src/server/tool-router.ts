import { classifyToolPolicy, type ToolPolicy } from '@/server/tool-policy'
import { toolRegistry } from '@/server/tools/registry'
import type { ToolDef } from '@/server/tools/types'

export interface RoutedTool {
  tool: ToolDef
  policy: ToolPolicy
}

export function routeToolInvocation(toolName: string): RoutedTool | null {
  const tool = toolRegistry.get(toolName)
  if (!tool) return null
  return {
    tool,
    policy: classifyToolPolicy(toolName),
  }
}
