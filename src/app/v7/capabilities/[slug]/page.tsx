export default async function V7CapabilityPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  // Keep the dynamic route as a compatibility fallback; the concrete routes below
  // are the primary customer-facing entry points for the runtime surfaces.
  const { V7CapabilityContent } = await import('../capability-page')
  return <V7CapabilityContent slug={slug} />
}
