'use client'

import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Layers, GitBranch, FolderOpen } from 'lucide-react'

type Workspace = {
  id: string
  projectId: string
  rootPath: string
  gitBranch?: string
  status: string
  createdAt: number
}

export default function WorkspacesPage() {
  const params = useParams()
  const projectId = params.projectId as string
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/workspaces?projectId=${projectId}`)
      .then((r) => r.json())
      .then((data) => setWorkspaces(data.workspaces ?? []))
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [projectId])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <Layers className="size-5" />
        <h1 className="text-lg font-semibold">Workspaces</h1>
        <Badge variant="outline">{workspaces.length}</Badge>
      </div>
      <ScrollArea className="flex-1">
        <div className="grid gap-3 md:grid-cols-2">
          {workspaces.map((ws) => (
            <Card key={ws.id}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FolderOpen className="size-4 text-muted-foreground" />
                  <span className="font-mono truncate">{ws.rootPath}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Badge variant={ws.status === 'ready' ? 'default' : 'secondary'}>
                    {ws.status}
                  </Badge>
                  {ws.gitBranch && (
                    <span className="flex items-center gap-1">
                      <GitBranch className="size-3" />
                      {ws.gitBranch}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {!loading && workspaces.length === 0 && (
            <div className="col-span-2 py-8 text-center text-sm text-muted-foreground">
              No workspaces yet.
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
