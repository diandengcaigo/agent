import type { AppSettingsRow } from '@/db/schema'

export type RealSmokeProvider = 'openai' | 'openai-compatible' | 'anthropic'

export interface ProviderSmokeReadiness {
  provider: RealSmokeProvider | null
  automatedReady: boolean
  missing: string[]
  command: string
  notes: string[]
}

type EnvLike = Record<string, string | undefined>

type SettingsLike = Pick<AppSettingsRow, 'openaiApiKey' | 'anthropicApiKey' | 'anthropicBaseUrl'>

const PROVIDERS: RealSmokeProvider[] = ['openai', 'openai-compatible', 'anthropic']

export function readProviderSmokeReadiness(
  env: EnvLike,
  settings?: SettingsLike | null,
): ProviderSmokeReadiness {
  const provider = parseProvider(env.AGENTHUB_REAL_SMOKE_PROVIDER)
  const missing: string[] = []
  const notes: string[] = []

  if (!provider) {
    missing.push('AGENTHUB_REAL_SMOKE_PROVIDER=openai|openai-compatible|anthropic')
  }

  if (!trim(env.AGENTHUB_REAL_SMOKE_MODEL)) {
    missing.push('AGENTHUB_REAL_SMOKE_MODEL')
  }

  if (provider) {
    const apiKey = readProviderApiKey(provider, env)
    if (!apiKey) {
      missing.push(
        provider === 'openai'
          ? 'AGENTHUB_REAL_SMOKE_API_KEY or OPENAI_API_KEY'
          : provider === 'anthropic'
            ? 'AGENTHUB_REAL_SMOKE_API_KEY or ANTHROPIC_API_KEY'
            : 'AGENTHUB_REAL_SMOKE_API_KEY',
      )
    }
    if (provider === 'openai-compatible' && !trim(env.AGENTHUB_REAL_SMOKE_BASE_URL)) {
      missing.push('AGENTHUB_REAL_SMOKE_BASE_URL')
    }
  }

  if (settings?.openaiApiKey) {
    notes.push('App settings contains an OpenAI key, but the gated Playwright smoke reads env vars only.')
  }
  if (settings?.anthropicApiKey) {
    notes.push('App settings contains an Anthropic key, but the gated Playwright smoke reads env vars only.')
  }
  if (settings?.anthropicBaseUrl) {
    notes.push('App settings contains an Anthropic base URL for manual Claude Code smoke.')
  }

  return {
    provider,
    automatedReady: missing.length === 0,
    missing,
    command: buildCommand(provider ?? 'openai'),
    notes,
  }
}

export function providerSmokeSkipReason(readiness: ProviderSmokeReadiness): string {
  if (readiness.automatedReady) return 'Provider smoke configuration is ready.'
  return `Provider smoke is not ready. Missing: ${readiness.missing.join(', ')}.`
}

function parseProvider(value: string | undefined): RealSmokeProvider | null {
  const normalized = trim(value)
  if (!normalized) return null
  return PROVIDERS.includes(normalized as RealSmokeProvider)
    ? (normalized as RealSmokeProvider)
    : null
}

function readProviderApiKey(provider: RealSmokeProvider, env: EnvLike): string | null {
  return (
    trim(env.AGENTHUB_REAL_SMOKE_API_KEY) ??
    (provider === 'openai' ? trim(env.OPENAI_API_KEY) : null) ??
    (provider === 'anthropic' ? trim(env.ANTHROPIC_API_KEY) : null)
  )
}

function trim(value: string | undefined): string | null {
  const normalized = value?.trim()
  return normalized ? normalized : null
}

function buildCommand(provider: RealSmokeProvider): string {
  const lines = [
    `$env:AGENTHUB_REAL_SMOKE_PROVIDER = "${provider}"`,
    '$env:AGENTHUB_REAL_SMOKE_MODEL = "your-model-id"',
    '$env:AGENTHUB_REAL_SMOKE_API_KEY = "your-provider-key"',
  ]
  if (provider === 'openai-compatible') {
    lines.push('$env:AGENTHUB_REAL_SMOKE_BASE_URL = "https://provider.example/v1"')
  }
  lines.push('pnpm exec playwright test e2e/native-real-provider-smoke.spec.ts --project=chromium')
  return lines.join('\n')
}
