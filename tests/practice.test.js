import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceHost } from './practice-fixture.js'
import {
  inspectPractice,
  createPractice,
  practice,
  checkEmpty,
} from '../src/practice.js'
import { loadProject, EmptyProject } from '../src/jira.js'
import { returnPlan } from '../src/analysis.js'
import { fleet } from '../src/sample.js'

function setup() {
  const host = practiceHost()
  const client = { request: host.request, id: '123', key: 'LAB' }
  let attempted = false
  const guard = {
    run: async (task) => {
      if (attempted) throw Error('already attempted')
      return task(() => {
        attempted = true
      })
    },
  }
  return { host, client, guard }
}
test('practice requires confirmation and fresh checks, creates only reviewed fields, links only new keys', async () => {
  const { host, client, guard } = setup()
  const preview = await inspectPractice(client)
  assert.deepEqual(host.writes, [])
  await assert.rejects(
    createPractice({ client, guard, preview, confirmed: false }),
    /confirm/,
  )
  assert.deepEqual(host.writes, [])
  const result = await createPractice({
    client,
    guard,
    preview,
    confirmed: true,
  })
  assert.equal(result.linked, true)
  assert.deepEqual(result.created, [
    'LAB-1',
    'LAB-2',
    'LAB-3',
    'LAB-4',
    'LAB-5',
  ])
  assert.equal(host.writes.length, 6)
  for (const [i, issue] of host.issues.entries()) {
    assert.equal(issue.fields.summary, practice[i].summary)
    assert.deepEqual(issue.fields.labels, practice[i].labels)
    assert.equal(issue.fields.project.id, '123')
    assert.equal(issue.fields.issuetype.id, i === 4 ? '2' : '1')
  }
  assert.deepEqual(host.writes[5].input, {
    type: { name: 'Relates' },
    inwardIssue: { key: 'LAB-2' },
    outwardIssue: { key: 'LAB-5' },
  })
  host.visible = host.issues.filter((i) =>
    i.fields.labels.includes('last-drive'),
  )
  const jobs = await loadProject(client.request, client.id)
  assert.equal(jobs.length, 4)
  assert.equal(returnPlan(fleet, jobs).minutes, 35)
  await assert.rejects(
    createPractice({ client, guard, preview, confirmed: true }),
    /already attempted/,
  )
  assert.equal(host.writes.length, 6)
})
test('no setup on hidden errors, missing permissions, unsupported fields, changed preview or competing tagged work', async () => {
  for (const mutate of [
    (h) => h.rights.pop(),
    (h) => h.fields.pop(),
    (h) => h.fields.push({ fieldId: 'customfield_1', required: true }),
    (h) => (h.fields[2].allowedValues[0].id = '999'),
    (h) => h.visible.push({ key: 'LAB-50' }),
    (h) => (h.fields[0].operations = []),
  ]) {
    const { host, client, guard } = setup()
    const preview = await inspectPractice(client)
    mutate(host)
    await assert.rejects(
      createPractice({ client, guard, preview, confirmed: true }),
    )
    assert.equal(host.writes.length, 0)
  }
  const broken = async () => ({ ok: true, json: async () => ({}) })
  await assert.rejects(
    loadProject(broken, 123),
    (e) => !(e instanceof EmptyProject),
  )
  await assert.rejects(checkEmpty({ id: 123, key: 'LAB', request: broken }))
})
test('each partial failure is terminal, reports only acknowledged keys and never cleans up or retries', async () => {
  for (let failure = 1; failure <= 6; failure++) {
    const { host, client, guard } = setup()
    const preview = await inspectPractice(client)
    host.failAt = failure
    const result = await createPractice({
      client,
      guard,
      preview,
      confirmed: true,
    })
    assert.deepEqual(
      result.created,
      host.issues.map((i) => i.key),
    )
    assert.equal(result.created.length, failure - 1)
    assert.equal(result.linked, false)
    assert.match(result.message, /No retries/)
    await assert.rejects(
      createPractice({ client, guard, preview, confirmed: true }),
    )
    assert.equal(host.writes.length, failure)
  }
})
test('lost acknowledgement and foreign keys cannot lead to links or repeated creates', async () => {
  for (const ambiguous of [
    async () => {
      throw Error('timeout')
    },
    async () => ({ status: 201, json: async () => ({ key: 'OTHER-5' }) }),
  ]) {
    const { host, client, guard } = setup()
    const preview = await inspectPractice(client)
    let attempts = 0
    client.request = (path, opts) =>
      path.endsWith('/issue')
        ? (attempts++, ambiguous())
        : host.request(path, opts)
    const result = await createPractice({
      client,
      guard,
      preview,
      confirmed: true,
    })
    assert.deepEqual(result.created, [])
    assert.equal(result.linked, false)
    assert.equal(attempts, 1)
    await assert.rejects(
      createPractice({ client, guard, preview, confirmed: true }),
    )
    assert.equal(attempts, 1)
  }
})
