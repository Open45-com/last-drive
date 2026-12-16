import test from 'node:test'
import assert from 'node:assert/strict'
import { loadProject, proposal } from '../src/jira.js'
import { publish, validDate, localDate } from '../src/delivery.js'
import { schedule } from '../src/engine.js'
import { fleet, requests } from '../src/sample.js'
import { jiraFields } from '../src/practice.js'
const issue = {
  key: 'LAB-5',
  fields: {
    summary: 'Reproduce blank display',
    labels: ['last-drive', 'ld-20-eu-42-h3-0-45'],
    priority: { name: 'High' },
  },
}
const response = (data) => ({ ok: true, json: async () => data })

test('real calendar dates and device-local shortcuts across month and year boundaries', () => {
  for (const day of [
    '2026-02-29',
    '2026-04-31',
    '2026-13-01',
    '0000-01-01',
    '2026-1-01',
    '',
    null,
  ])
    assert.equal(validDate(day), false)
  assert.ok(validDate('2028-02-29'))
  assert.equal(localDate(1, new Date(2028, 1, 28, 23, 59)), '2028-02-29')
  assert.equal(localDate(1, new Date(2026, 11, 31, 23, 59)), '2027-01-01')
})
async function setup(issues = [issue]) {
  const saved = await loadProject(async () => response({ issues }), 42)
  const state = { issues, calls: [], marker: null }
  const request = async (url, opts) => {
    state.calls.push(url)
    if (url.endsWith('/jql')) {
      assert.match(
        JSON.parse(opts.body).jql,
        /project = 42 AND labels = last-drive/,
      )
      return response({ issues: state.issues })
    }
    if (url.endsWith('/comment')) {
      assert.equal(opts.method, 'POST')
      state.body = JSON.parse(opts.body).body
      return state.post ? state.post() : response({ id: '712' })
    }
    assert.equal(opts.method, 'GET')
    return response(state.read ?? { id: '712', body: state.body })
  }
  state.args = {
    confirmed: true,
    imported: saved.map((j) => j.id),
    target: saved[0].id,
    saved,
    projectId: 42,
    cars: fleet,
    rows: schedule(fleet, saved),
    date: '2026-12-20',
    request,
    guard: async () => (task) =>
      task(state.marker, (v) => {
        state.marker = v
      }),
  }
  return state
}
test('confirmation, imported target and valid date required before any call', async () => {
  const { args, calls } = await setup()
  for (const patch of [
    { confirmed: false },
    { target: 'OTHER-1' },
    { imported: null },
    { date: '2025-02-29' },
    { rows: [] },
  ]) {
    await assert.rejects(publish({ ...args, ...patch }), /Confirm/)
  }
  assert.deepEqual(calls, [])
})
test('exact preview is posted once after fresh search, then verified by returned comment ID', async () => {
  const s = await setup()
  s.args.rows = schedule(fleet, [{ ...s.args.saved[0], duration: 15 }])
  assert.equal((await publish(s.args)).state, 'verified')
  assert.equal(
    s.body.content.map((p) => p.content[0].text).join('\n'),
    proposal(s.args.rows, s.args.date),
  )
  assert.equal((await publish(s.args)).state, 'verified')
  const path = '/rest/api/3/issue/LAB-5/comment'
  assert.deepEqual(s.calls, [
    '/rest/api/3/search/jql',
    path,
    path + '/712',
    path + '/712',
  ])
})
test('stale or missing Jira inputs block sending, even if the local draft is valid', async () => {
  for (const issues of [
    [],
    [issue, { ...issue, key: 'LAB-6' }],
    ...[
      { summary: 'Updated' },
      { priority: { name: 'Low' } },
      { labels: ['last-drive', 'ld-15-eu-42-h3-0-45'] },
    ].map((fields) => [{ ...issue, fields: { ...issue.fields, ...fields } }]),
  ]) {
    const s = await setup()
    s.issues = issues
    await assert.rejects(publish(s.args), /Nothing sent/)
    assert.equal(s.calls.length, 1)
    assert.equal(s.marker, null)
  }
})
test('read-back checks both ID and content and never resends a known comment', async () => {
  for (const wrongId of [true, false]) {
    const s = await setup()
    s.post = () => {
      s.read = {
        id: wrongId ? '713' : '712',
        body: wrongId ? s.body : { ...s.body, content: [] },
      }
      return response({ id: '712' })
    }
    const result = await publish(s.args)
    assert.equal(result.state, 'unverified')
    assert.equal(result.id, '712')
    s.read = null
    assert.equal((await publish(s.args)).state, 'verified')
    assert.equal(s.calls.length, 4)
  }
})
test('lost response, bad ID and server failure block any retry, explicit denial releases the guard', async () => {
  for (const post of [
    () => {
      throw Error('lost')
    },
    () => response({ id: '../' }),
    () => ({ ok: false, status: 503 }),
  ]) {
    const s = await setup()
    s.post = post
    for (let i = 0; i < 2; i++)
      assert.equal((await publish(s.args)).state, 'unknown')
    assert.equal(s.calls.length, 2)
  }
  const s = await setup()
  s.post = () => ({ ok: false, status: 403 })
  await assert.rejects(publish(s.args), /403/)
  assert.equal(s.marker, null)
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

test('duplicate protection must persist before a post, and a failed read never triggers a rewrite', async () => {
  const s = await setup()
  await assert.rejects(
    publish({
      ...s.args,
      guard: async () => (task) =>
        task(null, () => {
          throw Error()
        }),
    }),
    /Nothing sent/,
  )
  assert.equal(s.calls.length, 1)
  const readFails = async (url, opts) => {
    if (opts.method === 'GET') throw Error('Connection lost')
    return s.args.request(url, opts)
  }
  assert.equal(
    (await publish({ ...s.args, request: readFails })).state,
    'unverified',
  )
  assert.equal((await publish(s.args)).state, 'verified')
  assert.equal(s.calls.filter((path) => path.endsWith('/comment')).length, 1)
})

test('35-minute receipt covers every request through the 100-item limit and detects a missing final line', async () => {
  for (const size of [30, 100]) {
    const issues = Array.from({ length: size }, (_, i) => {
      const fields = jiraFields(requests[i % requests.length])
      return {
        key: 'LAB-' + (i + 1),
        id: String(i + 1),
        fields: { ...fields, priority: { name: fields.priority } },
      }
    })
    const s = await setup(issues)
    const cars = fleet.map((c) => (c.id === 'VX-01' ? { ...c, end: 35 } : c))
    const rows = schedule(cars, s.args.saved)
    const args = { ...s.args, rows, cars, date: '2026-12-17' }
    if (size === 30) {
      assert.equal(rows.filter((j) => j.at).length, 23)
      assert.ok(!rows.find((j) => j.id === 'LAB-7').at)
    }
    assert.equal((await publish(args)).state, 'verified')
    const lines = s.body.content.map((p) => p.content[0].text)
    assert.equal(lines.length, size + 1)
    assert.match(lines[0], /Proposed test plan · 2026-12-17/)
    assert.deepEqual(
      new Set(lines.slice(1).map((line) => line.split(' · ')[0])),
      new Set(args.imported),
    )
    s.read = {
      id: '712',
      body: { ...s.body, content: s.body.content.slice(0, -1) },
    }
    assert.equal((await publish(args)).state, 'unverified')
    s.read = null
    assert.equal((await publish(args)).state, 'verified')
    assert.equal(s.calls.filter((path) => path.endsWith('/comment')).length, 1)
  }
})
