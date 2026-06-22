import { runValidationCleanup } from './validation-cleanup'

interface CliOptions {
  apply: boolean
  dataDir?: string
  dbPath?: string
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { apply: false }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--apply') {
      options.apply = true
    } else if (arg === '--dry-run') {
      options.apply = false
    } else if (arg === '--data-dir') {
      const value = argv[i + 1]
      if (!value) throw new Error('--data-dir requires a value')
      options.dataDir = value
      i += 1
    } else if (arg === '--db-path') {
      const value = argv[i + 1]
      if (!value) throw new Error('--db-path requires a value')
      options.dbPath = value
      i += 1
    } else if (arg === '--') {
      continue
    } else if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return options
}

function printHelp(): void {
  console.log(`AgentHub validation cleanup

Usage:
  tsx src/server/validation-cleanup-cli.ts [--dry-run]
  tsx src/server/validation-cleanup-cli.ts --apply

Options:
  --dry-run        Print matched validation data without deleting it. Default.
  --apply          Delete matched validation conversations, unreferenced smoke agents, and local runtime dirs.
  --data-dir DIR   Override AGENTHUB_DATA_DIR.
  --db-path FILE   Override the SQLite database path.
`)
}

function main(): void {
  const options = parseArgs(process.argv.slice(2))
  const result = runValidationCleanup(options)
  const mode = result.applied ? 'APPLIED' : 'DRY RUN'

  console.log(`[${mode}] AgentHub validation cleanup`)
  console.log(`Data dir: ${result.dataDir}`)
  console.log(`DB: ${result.dbPath}`)
  console.log(`Conversations: ${result.conversations.length}`)
  for (const conversation of result.conversations) {
    console.log(`  - ${conversation.id} ${conversation.title}`)
  }
  console.log(`Agents: ${result.agents.length}`)
  for (const agent of result.agents) {
    console.log(`  - ${agent.id} ${agent.name}`)
  }
  console.log(`Directories: ${result.directories.length}`)
  for (const directory of result.directories) {
    console.log(`  - ${directory.reason} ${directory.path}`)
  }

  if (result.applied) {
    console.log(
      `Deleted: ${result.deletedConversations} conversation(s), ` +
        `${result.deletedAgents} agent(s), ${result.deletedDirectories} directories`,
    )
  } else {
    console.log('No data was deleted. Re-run with --apply to clean the matched data.')
  }
}

try {
  main()
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
