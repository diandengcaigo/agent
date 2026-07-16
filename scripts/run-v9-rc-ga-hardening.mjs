#!/usr/bin/env node
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { runHardeningStages, defaultRunStage, hardeningStages } from './run-v9-rc-ga-hardening-core.mjs'

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const allowDirty = process.argv.includes('--allow-dirty') || process.env.V9_HARDENING_ALLOW_DIRTY === '1'

  runHardeningStages({
    allowDirty,
    stages: hardeningStages,
    runStage: defaultRunStage,
  })
}
