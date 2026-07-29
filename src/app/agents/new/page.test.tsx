import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import AgentCreatePage from './page'

describe('/agents/new page', () => {
  it('renders the Nuwa agent creator shell', () => {
    const html = renderToStaticMarkup(<AgentCreatePage />)

    expect(html).toContain('/agents/new')
    expect(html).toContain('Nuwa Draft Wizard')
    expect(html).toContain('P3 Nuwa')
  })
})
