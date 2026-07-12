/**
 * v3 Org Isolation E2E test.
 *
 * Tests that projects created in Organization A are NOT visible
 * when querying from Organization B's scope.
 *
 * This test exercises the org isolation logic entirely through API calls.
 */

import { expect, test } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Helpers ──────────────────────────────────────────────────

async function createProject(orgId: string, name: string, goal: string) {
  const res = await fetch(`${BASE}/api/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: BASE,
      'x-org-id': orgId,
    },
    body: JSON.stringify({ name, goal }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`createProject failed (${res.status}): ${text}`)
  }
  return res.json() as Promise<{ project: { id: string } }>
}

async function listProjects(orgId: string) {
  const res = await fetch(`${BASE}/api/projects?orgId=${orgId}`, {
    headers: { 'x-org-id': orgId },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`listProjects failed (${res.status}): ${text}`)
  }
  const body = (await res.json()) as { projects?: Array<{ id: string; name: string }> }
  return body.projects ?? []
}

// ─── Tests ────────────────────────────────────────────────────

test.describe('V3 Org Isolation', () => {
  const orgA = 'e2e-org-a'
  const orgB = 'e2e-org-b'

  test('Org A creates a project; Org B should not see it', async () => {
    // 1. Create project in Org A
    const project = await createProject(orgA, 'Org A Secret Project', 'This is for Org A only')
    expect(project.project).toHaveProperty('id')
    expect(typeof project.project.id).toBe('string')

    // 2. List projects for Org A — should include the new project
    const orgAProjects = await listProjects(orgA)
    const foundInA = orgAProjects.some((p) => p.id === project.project.id)
    expect(foundInA).toBe(true)

    // 3. List projects for Org B — should NOT include the project
    const orgBProjects = await listProjects(orgB)
    const foundInB = orgBProjects.some((p) => p.id === project.project.id)
    expect(foundInB).toBe(false)

    // 4. List projects for Org B explicitly — should be empty or unrelated
    const orgBNames = orgBProjects.map((p) => p.name)
    expect(orgBNames).not.toContain('Org A Secret Project')
  })

  test('Multiple orgs have independent project lists', async () => {
    const projectA = await createProject(orgA, 'Project Alpha', 'Alpha goal')
    const projectB = await createProject(orgB, 'Project Beta', 'Beta goal')

    const projectsA = await listProjects(orgA)
    const projectsB = await listProjects(orgB)

    const idsA = new Set(projectsA.map((p) => p.id))
    const idsB = new Set(projectsB.map((p) => p.id))

    // Each project should only appear in its own org
    expect(idsA.has(projectA.project.id)).toBe(true)
    expect(idsA.has(projectB.project.id)).toBe(false)
    expect(idsB.has(projectB.project.id)).toBe(true)
    expect(idsB.has(projectA.project.id)).toBe(false)
  })
})
