import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, explain } from '../src/index.js'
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
  assert.equal(restored.scheduled, 22)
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
