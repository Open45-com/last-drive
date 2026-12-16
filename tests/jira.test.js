import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject, publish, proposal } from '../src/jira.js'
import { schedule } from '../src/engine.js'
import { fleet } from '../src/sample.js'
const issue = {
  key: 'LAB-5',
  fields: {
    summary: 'Reproduce blank display',
    labels: ['last-drive', 'ld-20-eu-42-h3-0-45'],
    priority: { name: 'High' },
  },
}
const response = (data) => ({ ok: true, json: async () => data })
test('search scoped to project, confirmed comment exactly matches preview', async () => {
  const calls = []
  const request = async (url, opts) => {
    calls.push({ url, ...JSON.parse(opts.body) })
    return response({ issues: [issue] })
  }
  const jobs = await loadProject(request, 42)
  assert.equal(calls[0].url, '/rest/api/3/search/jql')
  assert.match(calls[0].jql, /project = 42 AND labels = last-drive/)
  const rows = schedule(fleet, jobs)
  assert.equal(rows[0].at.car, 'VX-01')
  const args = {
    request,
    imported: ['LAB-5'],
    target: 'LAB-5',
    cars: fleet,
    rows,
    date: '2026-12-20',
  }
  await assert.rejects(publish(args))
  await assert.rejects(publish({ ...args, confirmed: true, target: 'OTHER-1' }))
  await assert.rejects(publish({ ...args, confirmed: true, imported: null }))
  assert.equal(calls.length, 1)
  await publish({ ...args, confirmed: true })
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url, '/rest/api/3/issue/LAB-5/comment')
  assert.equal(
    calls[1].body.content.map((p) => p.content[0].text).join('\n'),
    proposal(rows, args.date),
  )
  await assert.rejects(
    publish({
      ...args,
      confirmed: true,
      request: async () => ({ ok: false, status: 403 }),
    }),
    /403/,
  )
})
test('malformed, partial and inaccessible imports fail closed', async () => {
  for (const data of [
    { issues: [] },
    { issues: [issue], nextPageToken: 'next' },
    { issues: [{ ...issue, fields: { ...issue.fields, labels: [] } }] },
  ])
    await assert.rejects(loadProject(async () => response(data), 42))
  await assert.rejects(
    loadProject(async () => ({ ok: false, status: 403 }), 42),
    /403/,
  )
  await assert.rejects(
    loadProject(async () => response({ issues: [issue] }), '42 OR something'),
  )
})
