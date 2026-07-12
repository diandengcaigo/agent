import { existsSync } from 'node:fs'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

const DATA_DIR =
  process.env.AGENTHUB_DATA_DIR ??
  path.resolve(process.cwd(), '.agenthub-data')
const DB_PATH = path.join(DATA_DIR, 'agenthub.db')

export async function POST(req: NextRequest) {
  void req
  try {
    const exists = existsSync(DB_PATH)
    return NextResponse.json({
      created: !exists,
      existed: exists,
      dataDir: DATA_DIR,
      dbPath: DB_PATH,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[instance] init error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
