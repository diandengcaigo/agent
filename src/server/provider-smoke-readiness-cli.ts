import { getAppSettings } from './settings-service'
import { providerSmokeSkipReason, readProviderSmokeReadiness } from './provider-smoke-readiness'

function parseArgs(argv: string[]): { strict: boolean } {
  const options = { strict: false }
  for (const arg of argv) {
    if (arg === '--strict') options.strict = true
    else if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return options
}

function printHelp(): void {
  console.log(`AgentHub provider smoke readiness

Usage:
  tsx src/server/provider-smoke-readiness-cli.ts
  tsx src/server/provider-smoke-readiness-cli.ts --strict

Options:
  --strict   Exit 1 when the gated provider smoke env vars are incomplete.
`)
}

async function main(): Promise<void> {
  const { strict } = parseArgs(process.argv.slice(2))
  const settings = await getAppSettings()
  const readiness = readProviderSmokeReadiness(process.env, settings)

  console.log('[AgentHub] Provider smoke readiness')
  console.log(`Provider: ${readiness.provider ?? 'not configured'}`)
  console.log(`Automated smoke ready: ${readiness.automatedReady ? 'yes' : 'no'}`)
  if (readiness.missing.length > 0) {
    console.log('Missing:')
    for (const item of readiness.missing) console.log(`  - ${item}`)
  }
  if (readiness.notes.length > 0) {
    console.log('Notes:')
    for (const note of readiness.notes) console.log(`  - ${note}`)
  }
  console.log('')
  console.log(providerSmokeSkipReason(readiness))
  console.log('')
  console.log('Command template:')
  console.log(readiness.command)

  if (strict && !readiness.automatedReady) process.exit(1)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
