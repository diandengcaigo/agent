import { NextResponse } from 'next/server'
import { statSync } from 'node:fs'
import { resolve, join } from 'node:path'

const DATA_DIR =
  process.env.AGENTHUB_DATA_DIR ??
  resolve(process.cwd(), '.agenthub-data')

const DB_PATH = join(DATA_DIR, 'agenthub.db')

export async function GET() {
  let dbSize = 0
  try {
    const stats = statSync(DB_PATH)
    dbSize = stats.size
  } catch {
    // DB file may not exist yet
  }

  return NextResponse.json({
    dataDir: DATA_DIR,
    dbSize,
  })
}
