import V9ValidationPage from '../page'

export const dynamic = 'force-dynamic'

type ValidationDetailSearchParams = {
  orgId?: string
  role?: string
  q?: string
  projectId?: string
  partnerId?: string
  feedbackId?: string
  signalId?: string
  v8Commercialization?: string
  v8Federation?: string
  v9CustomerValidation?: string
}

export default async function V9ValidationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams?: Promise<ValidationDetailSearchParams>
}) {
  const { id } = await params
  const query = (await searchParams) ?? {}
  return V9ValidationPage({
    searchParams: Promise.resolve({
      ...query,
      validationRecordId: id,
    }),
  })
}
