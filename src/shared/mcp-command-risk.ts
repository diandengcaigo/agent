export type McpCommandRiskLevel = 'low' | 'medium' | 'high'

export interface McpCommandRisk {
  level: McpCommandRiskLevel
  reasons: string[]
}

export interface McpCommandRiskInput {
  transport?: 'stdio' | 'sse' | null
  command?: string | null
  args?: string[] | null
  url?: string | null
}

const SHELL_COMMANDS = new Set([
  'bash',
  'bash.exe',
  'cmd',
  'cmd.exe',
  'powershell',
  'powershell.exe',
  'pwsh',
  'pwsh.exe',
  'sh',
  'sh.exe',
  'zsh',
])

const SHELL_EXEC_FLAGS = new Set(['/c', '-c', '-command', '--command'])

const HIGH_RISK_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\brm\s+-(?:[a-z]*r[a-z]*f|[a-z]*f[a-z]*r)\b/i, reason: 'destructive rm -rf payload' },
  { pattern: /\bdel(?:ete)?\s+\/[a-z]*s\b/i, reason: 'destructive recursive delete payload' },
  { pattern: /\brmdir\s+\/[a-z]*s\b/i, reason: 'destructive recursive directory removal payload' },
  { pattern: /\bremove-item\b[\s\S]*\s-(?:recurse|r)\b/i, reason: 'destructive PowerShell Remove-Item payload' },
  { pattern: /\bformat(?:\.com)?\b/i, reason: 'destructive format command' },
  { pattern: /\binvoke-expression\b|\biex\b/i, reason: 'PowerShell invoke-expression payload' },
  { pattern: /\b(?:curl|wget)\b[\s\S]*(?:\||;|&&)\s*(?:sh|bash|pwsh|powershell)\b/i, reason: 'download-and-execute shell payload' },
]

export function assessMcpCommandRisk(input: McpCommandRiskInput): McpCommandRisk {
  if (input.transport !== 'stdio') return { level: 'low', reasons: [] }

  const command = normalizeCommandName(input.command)
  const args = input.args ?? []
  const joinedArgs = args.join(' ')
  const fullCommand = [input.command ?? '', ...args].join(' ')
  const reasons: string[] = []

  if (isShellCommand(command) && args.some((arg) => SHELL_EXEC_FLAGS.has(arg.toLowerCase()))) {
    reasons.push('shell wrapper executes an inline command outside the AgentHub sandbox')
  }

  if (isPowerShellCommand(command) && args.some((arg) => /^-e(?:ncodedcommand)?$/i.test(arg))) {
    reasons.push('encoded PowerShell command hides the executed payload')
  }

  for (const { pattern, reason } of HIGH_RISK_PATTERNS) {
    if (pattern.test(joinedArgs) || pattern.test(fullCommand)) reasons.push(reason)
  }

  const uniqueReasons = Array.from(new Set(reasons))
  const hasHighRisk = uniqueReasons.some(
    (reason) => reason.includes('destructive') || reason.includes('encoded') || reason.includes('download-and-execute') || reason.includes('invoke-expression'),
  )
  if (hasHighRisk) return { level: 'high', reasons: uniqueReasons }
  if (uniqueReasons.length > 0) return { level: 'medium', reasons: uniqueReasons }
  return { level: 'low', reasons: [] }
}

export function isMcpCommandRiskAcknowledgementRequired(risk: McpCommandRisk): boolean {
  return risk.level === 'medium' || risk.level === 'high'
}

function normalizeCommandName(command: string | null | undefined): string {
  const raw = (command ?? '').trim().replace(/^["']|["']$/g, '')
  const name = raw.split(/[\\/]/).pop() ?? raw
  return name.toLowerCase()
}

function isShellCommand(command: string): boolean {
  return SHELL_COMMANDS.has(command)
}

function isPowerShellCommand(command: string): boolean {
  return command === 'powershell' || command === 'powershell.exe' || command === 'pwsh' || command === 'pwsh.exe'
}
