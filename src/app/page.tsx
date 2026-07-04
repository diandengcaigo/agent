import { existsSync } from 'node:fs'
import path from 'node:path'

import { ArtifactPreviewPanel } from '@/components/artifact-preview-panel'
import { ChatPanel } from '@/components/chat-panel'
import { FileExplorerPanel } from '@/components/file-explorer-panel'
import { InstancePicker } from '@/components/instance-picker'
import { MessageHighlightLayer } from '@/components/message-highlight-layer'
import { MobileBottomNav } from '@/components/mobile-bottom-nav'
import { SelectionPopover } from '@/components/selection-popover'
import { Sidebar } from '@/components/sidebar'
import { WorkspaceFrame } from '@/components/workspace-frame'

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
    <WorkspaceFrame>
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <Sidebar />
        <ChatPanel />
        <FileExplorerPanel />
        <ArtifactPreviewPanel />
        <SelectionPopover />
        <MessageHighlightLayer />
      </div>
      <MobileBottomNav />
    </WorkspaceFrame>
  )
}
