import { execFileSync } from 'node:child_process'
import test from 'node:test'
import assert from 'node:assert/strict'
import api from '@forge/api'
import { handler } from '../src/resolver.js'
import { readLinks } from '../src/graph.js'
import { contextFor } from '../src/contextData.js'
import { simulate, explain } from '../src/index.js'
import { compareFleets, returnPlan } from '../src/analysis.js'
import { fleet, requests } from '../src/sample.js'
import { schedule, comparePlans } from '../src/engine.js'
const context = { accountId: 'viewer', cloudId: 'cloud-abc' }
const payload = { issueId: '1234', cloudId: 'wrong' }
const graph = {
  data: {
    jiraWorkItemHierarchy: {
      edges: [{ node: { id: 'ari:cloud:jira:cloud-abc:issue/71' } }],
    },
  },
}
const response = (body, status = 200) => ({
  ok: status === 200,
  status,
  json: async () => body,
})

test('resolver uses Forge viewer identity, server cloud ID and tenant-tested linked work hierarchy', async (t) => {
  const logs = []
  t.mock.method(console, 'info', (_, detail) => logs.push(detail))
  t.mock.method(api, 'asUser', () => ({
    requestTeamworkGraph: async (query, vars) => {
      assert.match(
        query,
        /jiraWorkItemHierarchy\(id: \$id, kinds: \[LINKED, BLOCKS, BLOCKED_BY\], first: 5\)/,
      )
      assert.deepEqual(vars, { id: 'ari:cloud:jira:cloud-abc:issue/1234' })
      assert.match(query, /on JiraWorkItem \{ id \}/)
      assert.doesNotMatch(query, /summary|assignee|issueType|key/)
      return response(graph)
    },
    requestJira: async (path, options) => {
      assert.equal(path.value, '/rest/api/3/issue/bulkfetch')
      assert.equal(options.method, 'POST')
      assert.deepEqual(JSON.parse(options.body), {
        issueIdsOrKeys: ['71'],
        fields: ['summary', 'issuetype', 'assignee'],
      })
      return response({
        issues: [
          {
            id: '71',
            key: 'LAB-71',
            fields: {
              issuetype: { name: 'Bug' },
              summary: 'Blank display',
              assignee: { displayName: 'Morgan' },
            },
          },
        ],
      })
    },
  }))
  const result = await handler(
    {
      call: { functionKey: 'linked-defects', payload },
      context: { cloudId: 'wrong' },
    },
    {
      principal: { accountId: 'viewer' },
      installContext: 'ari:cloud:jira::site/cloud-abc',
    },
  )
  assert.equal(result.source, 'graph')
  assert.equal(result.items[0].owner, 'Morgan')
  assert.equal(result.more, false)
  assert.deepEqual(logs, [{ status: 200, reason: 'success', count: 1 }])
})
test('a title check keeps the Jira link and never verifies an edited summary', async () => {
  const result = await readLinks(
    { context, payload },
    async () =>
      response({
        errors: [{ extensions: { classification: 'OperationNotSupported' } }],
      }),
    null,
    () => {},
    async () => [{ key: 'AUTO-32', title: 'Audio' }],
  )
  const view = await contextFor(async () => result, {
    issueId: '1234',
    fallback: [
      { key: 'AUTO-32', summary: 'Audio' },
      { key: 'AUTO-32', summary: 'Changed' },
    ],
  })
  assert.equal(view.source, 'jira')
  assert.deepEqual(
    view.items.map((item) => item.verified),
    [true, false],
  )
})
test('Graph sanitizes failure diagnostics and never returns partial restricted data', async () => {
  const errors = [
    {
      message: 'private',
      path: ['jiraWorkItemHierarchy', 'edges', 0, 'node', 'private'],
      extensions: { code: 'FORBIDDEN' },
    },
  ]
  for (const [fn, reason] of [
    [async () => response({ ...graph, errors }), 'graphql_error'],
    [async () => response({ errors }, 403), 'http_error'],
    [
      async () => response({ errors: [{ extensions: { code: 'private' } }] }),
      'graphql_error',
    ],
    [async () => response({}), 'missing_connection'],
    [
      async () => {
        throw Error('private')
      },
      'transport_error',
    ],
    [
      async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw Error('private')
        },
      }),
      'invalid_json',
    ],
  ]) {
    const logs = []
    const result = await readLinks({ context, payload }, fn, undefined, (x) =>
      logs.push(x),
    )
    assert.deepEqual(result, { source: 'unavailable', items: [] })
    assert.equal(logs[0].reason, reason)
    assert.doesNotMatch(
      JSON.stringify(logs),
      /private|1234|LAB-71|Morgan|cloud-abc/,
    )
    if (logs[0].status === 403)
      assert.deepEqual(logs[0], {
        reason,
        status: 403,
        code: 'FORBIDDEN',
        path: 'jiraWorkItemHierarchy.edges.[].node.?',
      })
  }
  let called = false
  await readLinks(
    { context: {}, payload },
    () => {
      called = true
    },
    undefined,
    () => {},
  )
  assert.equal(called, false)
})
test('Jira fallback is labeled and limited to imported fields, missing links are explicit', async () => {
  const result = await contextFor(
    async () => {
      throw Error('Access denied')
    },
    { issueId: '123', fallback: [{ key: 'LAB-71' }] },
  )
  assert.equal(result.source, 'jira')
  assert.match(result.message, /Jira REST/)
  assert.deepEqual(result.items, [{ key: 'LAB-71' }])
  const none = await contextFor(async () => ({ source: 'graph', items: [] }), {
    issueId: '4',
  })
  assert.match(none.message, /no visible linked/)
})
test('both exported agent and MCP handlers call only asUser Jira search, never an app identity or write', async (t) => {
  const calls = []
  t.mock.method(api, 'asUser', () => ({
    requestJira: async (path, options) => {
      calls.push([path.value, JSON.parse(options.body).jql])
      return response({
        issues: [
          {
            key: 'AUTO-9',
            fields: {
              summary: 'Test',
              priority: { name: 'High' },
              labels: ['ld-20-eu-42-h3-0-45'],
            },
          },
        ],
      })
    },
  }))
  const input = { projectId: '10203', vehicleId: 'VX-01' }
  const lost = await simulate(input)
  const restore = await explain({ ...input, window: '20', issueKey: 'AUTO-9' })
  assert.equal(lost.scheduled, 0)
  assert.equal(restore.scheduled, 1)
  assert.equal(lost.recovery.minutes, 20)
  assert.equal(calls.length, 2)
  for (const [path, jql] of calls) {
    assert.equal(path, '/rest/api/3/search/jql')
    assert.match(jql, /project = 10203 AND/)
  }
})
test('shortest recovery is recomputed after edits, and impossible sets have no promise', () => {
  const original = returnPlan(fleet, requests)
  assert.deepEqual(original, {
    ids: ['IVI-102', 'IVI-103'],
    minutes: 35,
    short: ['IVI-102'],
    full: 24,
    withdrawn: 21,
    twenty: 22,
  })
  const edit = requests.map((j) =>
    j.id === 'IVI-103' ? { ...j, duration: 20 } : j,
  )
  assert.equal(returnPlan(fleet, edit).minutes, 40)
  assert.equal(
    returnPlan(fleet, [
      requests[1],
      { ...requests[1], duration: 30, id: 'IVI-500' },
    ]).minutes,
    null,
  )
  assert.equal(returnPlan(fleet, []).minutes, null)
})
test('scenario controls include a tie and a coverage loss, with no overlapping repair', () => {
  const scenarios = compareFleets(fleet, requests)
  assert.equal(scenarios.length, 6)
  assert.deepEqual(
    scenarios.map((s) => s.protect.total - s.first.total),
    [2, 1, 1, 0, 1, -1],
  )
  assert.equal(scenarios[5].protect.exclusive, 11)
  assert.equal(scenarios[5].first.exclusive, 10)
  const job = { ...requests[1], start: 0, end: 20 }
  const jobs = [
    { ...job, id: 'AUTO-10' },
    { ...job, id: 'AUTO-2' },
  ]
  for (const mode of ['protect', 'first']) {
    const rows = schedule(fleet, jobs, mode)
    assert.equal(rows[0].status, 'Tradeoff')
    assert.equal(rows[1].at.start, 0)
  }
})

test('MCP isolates AUTO withdrawal losses from the existing backlog, then reports 20-minute recovery', async (t) => {
  const fields = JSON.parse(
    execFileSync(process.execPath, ['tools-demo.mjs'], { encoding: 'utf8' }),
  )
  const issues = fields.map((f, i) => ({
    key: 'AUTO-' + (i + 1),
    fields: { ...f, priority: { name: f.priority } },
  }))
  t.mock.method(api, 'asUser', () => ({
    requestJira: async () => response({ issues }),
  }))
  const payload = { projectId: '10203', vehicleId: 'VX-01' }
  const loss = await simulate(payload)
  assert.deepEqual(loss.newlyUnassigned, ['AUTO-2', 'AUTO-3', 'AUTO-7'])
  assert.deepEqual(loss.moved, ['AUTO-4'])
  assert.deepEqual(loss.recovered, [])
  assert.equal(loss.scheduledBefore, 24)
  assert.equal(loss.scheduledAfter, 21)
  assert.deepEqual(
    loss.details.map((j) => j.id),
    loss.newlyUnassigned,
  )
  for (const id of ['AUTO-25', 'AUTO-26']) {
    assert.ok(loss.alreadyUnassigned.includes(id))
    assert.ok(!loss.summary.includes(id))
  }
  assert.equal(loss.alreadyUnassigned.length, 6)
  assert.match(loss.summary, /Newly unassigned: 3/)
  const restored = await explain({ ...payload, window: '20' })
  assert.equal(restored.scheduledBefore, 21)
  assert.equal(restored.scheduledAfter, 22)
  assert.deepEqual(restored.recovered, ['AUTO-2'])
  assert.deepEqual(restored.newlyUnassigned, [])
})

test('hydration caps links, rejects cross-site ARIs, deduplicates and filters unrelated or denied Jira results', async () => {
  const links = [
    'ari:cloud:jira:cloud-abc:issue/31',
    '31',
    'ari:cloud:jira:other:issue/55',
    '32',
    '33',
    '34',
  ]
  const graphRequest = async () =>
    response({
      data: {
        jiraWorkItemHierarchy: { edges: links.map((id) => ({ node: { id } })) },
      },
    })
  let calls = 0
  const logs = []
  const result = await readLinks(
    { context, payload },
    graphRequest,
    async (ids) => {
      calls++
      assert.deepEqual(ids, ['31', '32', '33'])
      return response({
        issues: [
          { id: '31', key: 'LAB-31', fields: { summary: 'Test' } },
          { id: '55', key: 'PRIVATE-55', fields: {} },
        ],
        issueErrors: [{ message: 'secret' }],
      })
    },
    (x) => logs.push(x),
  )
  assert.equal(calls, 1)
  assert.equal(result.partial, true)
  assert.equal(result.more, true)
  assert.deepEqual(
    result.items.map((j) => j.key),
    ['LAB-31'],
  )
  assert.equal(result.items[0].owner, 'Owner unavailable')
  assert.deepEqual(logs, [{ reason: 'success', count: 1, status: 200 }])
  for (const [lookup, reason] of [
    [async () => response({ message: 'secret' }, 403), 'jira_http_error'],
    [async () => response({ issues: [] }), 'jira_no_visible_items'],
    [
      async () => {
        throw Error('secret')
      },
      'jira_transport_error',
    ],
  ]) {
    const failed = await readLinks(
      { context, payload },
      graphRequest,
      lookup,
      (x) => logs.push(x),
    )
    assert.equal(failed.source, 'unavailable')
    assert.equal(logs.at(-1).reason, reason)
  }
  assert.doesNotMatch(JSON.stringify(logs), /secret|PRIVATE|LAB-/)
  const empty = await readLinks(
    { context, payload },
    async () => response({ data: { jiraWorkItemHierarchy: { edges: [] } } }),
    async () => {
      calls++
    },
    () => {},
  )
  assert.equal(empty.items.length, 0)
  assert.equal(calls, 1)
})

function metrics(rows) {
  const booked = rows.filter((j) => j.at)
  return [
    booked.filter((j) => j.priority === 1).length,
    booked.filter((j) => j.only).length,
    booked.length,
  ]
}
function checkSelection(cars, jobs) {
  const { first, scarce, selected, useFirst } = comparePlans(cars, jobs)
  const base = metrics(first),
    raw = metrics(scarce),
    actual = metrics(selected)
  assert.deepEqual(first, schedule(cars, jobs, 'first'))
  const delta = actual.map((v, i) => v - base[i])
  assert.ok(delta.every((x) => x === 0) || delta.some((x) => x > 0))
  const shouldSwitch =
    raw.every((v, i) => v <= base[i]) && raw.some((v, i) => v < base[i])
  assert.equal(useFirst, shouldSwitch)
  assert.deepEqual(selected, shouldSwitch ? first : scarce)
  return { delta, useFirst }
}
test('160 reference availability cases keep every genuine tradeoff and reject dominated plans', () => {
  const tally = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  let switches = 0
  for (let mask = 0; mask < 16; mask++)
    for (let minutes = 0; minutes <= 45; minutes += 5) {
      const cars = fleet.map((c, i) =>
        i
          ? { ...c, off: !(mask & (1 << (i - 1))) }
          : { ...c, off: minutes === 0, end: minutes || 45 },
      )
      const { delta, useFirst } = checkSelection(cars, requests)
      if (useFirst) switches++
      delta.forEach((n, i) => tally[i][1 - Math.sign(n)]++)
    }
  assert.equal(switches, 30)
  assert.deepEqual(tally, [
    [32, 128, 0],
    [53, 107, 0],
    [37, 101, 22],
  ])
})
test('dominance is independent of sample IDs, priority, configuration, fleet size and window length', () => {
  let seed = 471
  const rand = (n) => {
    seed = (seed * 16807) % 2147483647
    return seed % n
  }
  for (let i = 0; i < 100; i++) {
    const cars = fleet
      .slice(0, 1 + rand(5))
      .map((c, k) => ({
        ...c,
        id: 'CAR-' + k,
        start: 5 * rand(7),
        end: 60 + 5 * rand(13),
        hardware: rand(2) ? 'H2' : 'H3',
      }))
    const jobs = requests.map((j, k) => ({
      ...j,
      id: 'QA-' + (300 - k),
      priority: 1 + rand(3),
      duration: 5 + 5 * rand(8),
      region: ['EU', 'US', '*'][rand(3)],
    }))
    checkSelection(cars, jobs)
  }
})
