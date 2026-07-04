import { describe, expect, it } from 'vitest'

import { summarizePaacComposeGate } from './paac-compose-gate'

describe('paac-compose-gate', () => {
  it('skips local docker probes by default', () => {
    const gate = summarizePaacComposeGate()

    expect(gate.checks.find((check) => check.id === 'compose-config')?.current).toContain('skipped')
    expect(gate.checks.find((check) => check.id === 'daemon-readiness')?.current).toContain('skipped')
    expect(gate.configReady).toBe(false)
    expect(gate.daemonReady).toBe(false)
  })

  it('summarizes compose and daemon readiness from local files', () => {
    const gate = summarizePaacComposeGate(
      `FROM node:22-alpine
       HEALTHCHECK --interval=30s CMD curl -f http://localhost:3000/api/platform || exit 1
       EXPOSE 3000
       ENV AGENTHUB_DATA_DIR=/app/.agenthub-data
       CMD ["node", "server.js"]`,
      `services:
  agenthub:
    ports:
      - '3000:3000'
    volumes:
      - agenthub-data:/app/.agenthub-data
    healthcheck:
      test: ['CMD', 'curl', '-f', 'http://localhost:3000/api/platform']`,
      {
        id: 'compose-config',
        title: 'Compose config',
        target: 'docker compose config renders successfully',
        status: 'pass',
        current: 'docker compose config rendered successfully',
        evidence: ['mock'],
      },
      {
        id: 'daemon-readiness',
        title: 'Docker daemon readiness',
        target: 'docker daemon is available for image build',
        status: 'warn',
        current: 'Docker daemon not available on this machine',
        evidence: ['mock'],
      },
    )

    expect(gate.totalSignals).toBe(4)
    expect(gate.configReady).toBe(true)
    expect(gate.daemonReady).toBe(false)
    expect(gate.checks.some((check) => check.id === 'compose-config')).toBe(true)
  })
})
