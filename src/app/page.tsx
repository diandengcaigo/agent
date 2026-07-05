import { existsSync } from 'node:fs'
import path from 'node:path'

import { ArtifactPreviewPanel } from '@/components/artifact-preview-panel'
import { ChatPanel } from '@/components/chat-panel'
import { FileExplorerPanel } from '@/components/file-explorer-panel'
import { InstancePicker } from '@/components/instance-picker'
import { MessageHighlightLayer } from '@/components/message-highlight-layer'
import { SelectionPopover } from '@/components/selection-popover'
import { Sidebar } from '@/components/sidebar'

const DATA_DIR =
  process.env.AGENTHUB_DATA_DIR ??
  path.resolve(process.cwd(), '.agenthub-data')
const DB_PATH = path.join(DATA_DIR, 'agenthub.db')

export default function Home() {
  const dbExists = existsSync(DB_PATH)

  if (!dbExists) {
    return <InstancePicker dataDir={DATA_DIR} isFirstRun={true} />
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <ChatPanel />
      <FileExplorerPanel />
      <ArtifactPreviewPanel />
      <SelectionPopover />
      <MessageHighlightLayer />
    </div>
  )
}
