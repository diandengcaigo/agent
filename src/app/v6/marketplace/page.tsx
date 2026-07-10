import { isV6Enabled } from '@/config/v6-features'

const CHECKLIST = [
  'Plugin certification',
  'Compatibility matrix',
  'Dependency resolution',
  'Private registry story',
  'Publishing and install docs',
] as const

export default function MarketplacePage() {
  const enabled = isV6Enabled('marketplace3')

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Marketplace 3.0</h1>
          <p className="mt-2 text-muted-foreground">
            Marketplace 3.0 是第三方能力分发的 GA 路由占位页。它的存在是为了让 customer-ready 包里能明确指出待交付的能力边界。
          </p>
        </div>

        <div className="inline-flex w-fit rounded-full border px-3 py-1 text-sm font-medium">
          {enabled ? '已启用' : 'planned'}
        </div>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        {CHECKLIST.map((item) => (
          <div key={item} className="rounded-lg border bg-card p-4">
            <h3 className="font-semibold">{item}</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              需要配套说明和验证证据，避免只留下一个空路由。
            </p>
          </div>
        ))}
      </section>
    </div>
  )
}
