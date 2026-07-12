import Link from 'next/link'

import { isV6Enabled } from '@/config/v6-features'
import { listDeploymentManifests } from '@/server/deployment-service'

export const dynamic = 'force-dynamic'

export default function GitOpsPage() {
  const enabled = isV6Enabled('gitopsDelivery')
  const deployments = listDeploymentManifests()

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">GitOps Delivery</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            这里读取本机真实的 deployment 清单、预览路径和下载入口，不再只是一个说明页。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {enabled ? 'feature-flag on' : 'feature-flag off'}
          </span>
          <span className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
            {deployments.length} deployment(s)
          </span>
        </div>
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {deployments.length > 0 ? (
          deployments.map((deployment) => (
            <article key={deployment.id} className="rounded-2xl border bg-card p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{deployment.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {deployment.id} · v{deployment.version}
                  </p>
                </div>
                <span className="rounded-full border px-2.5 py-1 text-xs font-medium">
                  {deployment.sourceType}
                </span>
              </div>

              <dl className="mt-4 grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Preview</dt>
                  <dd className="font-mono text-xs">{deployment.previewPath}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Entry</dt>
                  <dd className="font-mono text-xs">{deployment.sourceEntry}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Files</dt>
                  <dd>{deployment.sourceFiles.length}</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2 text-sm">
                <Link href={deployment.previewPath} className="rounded-full border px-3 py-1.5 font-medium">
                  Open preview
                </Link>
                <Link href={deployment.sourceDownloadPath} className="rounded-full border px-3 py-1.5 font-medium">
                  Source zip
                </Link>
                <Link href={deployment.containerDownloadPath} className="rounded-full border px-3 py-1.5 font-medium">
                  Container zip
                </Link>
              </div>
            </article>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed p-8 text-sm text-muted-foreground">
            当前没有可读到的 deployment。先通过部署工具生成一个 web_app，再回到这里查看真实交付状态。
          </div>
        )}
      </section>
    </div>
  )
}
