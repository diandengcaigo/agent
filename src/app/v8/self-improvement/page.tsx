import { redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function V8SelfImprovementRedirectPage() {
  redirect('/v8/improvements')
}
