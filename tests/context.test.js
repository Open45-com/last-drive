import test from 'node:test'
import assert from 'node:assert/strict'
import { contextFor } from '../src/graph.js'
import { analyze, explain } from '../src/index.js'
const job = { id: 'LAB-1', issueId: '12', links: ['18', '18', 'not-an-id'] }
const data = {
  item0: {
    key: 'LAB-1',
    issueType: { name: 'Task' },
    assignee: { name: 'Sam' },
  },
  item1: {
    key: 'LAB-7',
    issueType: { name: 'Bug' },
    summary: 'Blank display',
    assignee: { name: 'Robin' },
  },
}

test('graph reads just visible linked IDs as Jira ARIs, returns defect and owner', async () => {
  const result = await contextFor(
    async (query, variables) => {
      assert.match(query, /jiraWorkItem\(id: \$id1\)/)
      assert.deepEqual(variables, {
        id0: 'ari:cloud:jira:abc-123:issue/12',
        id1: 'ari:cloud:jira:abc-123:issue/18',
      })
      return { data }
    },
    'abc-123',
    job,
  )
  assert.equal(result.items[1].owner, 'Robin')
  assert.equal(result.items[1].type, 'Bug')
})
test('graph denial, partial errors and missing context never leak data', async () => {
  for (const fn of [
    undefined,
    async () => {
      throw Error('forbidden')
    },
    async () => ({ data, errors: [{ message: 'secret' }] }),
    async () => ({ data: { item1: data.item1 } }),
  ]) {
    const result = await contextFor(fn, 'abc-123', job)
    assert.deepEqual(result.items, [])
    assert.match(result.message, /unavailable/)
  }
})
test('Rovo calculates a specific counterfactual and a 20 minute control', async () => {
  const payload = {
    projectId: 'sample',
    vehicleId: 'VX-01',
    window: 'withdrawn',
    issueKey: 'IVI-107',
  }
  const answer = await explain(payload)
  assert.equal(answer.details[0].status, 'Tradeoff')
  assert.ok(answer.details[0].alternatives.some((a) => a.defer && a.slot))
  const restored = await explain({
    ...payload,
    issueKey: 'IVI-102',
    window: '20',
  })
  assert.equal(restored.details[0].status, 'Assigned')
  assert.equal(restored.scheduled, 21)
})
test('live analysis uses scoped Jira search and never falls back to synthetic requests', async () => {
  const payload = { projectId: '123', vehicleId: 'VX-01', window: 'withdrawn' }
  const response = await analyze(payload, async (path, opts) => {
    assert.equal(path, '/rest/api/3/search/jql')
    assert.match(JSON.parse(opts.body).jql, /project = 123 AND/)
    return {
      ok: true,
      json: async () => ({
        issues: [
          {
            key: 'LAB-1',
            fields: {
              labels: ['ld-20-eu-42-h3-0-45'],
              summary: 'Test',
              priority: { name: 'High' },
            },
          },
        ],
      }),
    }
  })
  assert.equal(response.total, 1)
  assert.equal(response.changes[0].id, 'LAB-1')
  await assert.rejects(
    analyze(payload, async () => ({ ok: false, status: 403 })),
    /403/,
  )
  await assert.rejects(analyze({ ...payload, projectId: '' }), /numeric/)
})
