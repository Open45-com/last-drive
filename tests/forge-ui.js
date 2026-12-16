import { localDate } from '../src/delivery.js'
import { practiceHost } from './practice-fixture.js'
import { requests } from '../src/sample.js'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Run the packaged UI and real Forge SDK against a local, simulated Jira host.
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
})
try {
  const p = await b.newPage({ viewport: { width: 1000, height: 1020 } })
  p.setDefaultTimeout(5000)
  const calls = []
  const setup = practiceHost()
  await p.exposeFunction('practiceApi', async (path, options) => {
    const { status, body } = await setup.request(path, options)
    if (body.key) body.key = body.key.replace('LAB-', 'AUTO-')
    return {
      status,
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
    }
  })
  p.on('console', (msg) => {
    if (msg.text().startsWith('mock:')) calls.push(msg.text().slice(5))
  })
  await p.route('**/*', async (r) => {
    const url = new URL(r.request().url())
    assert.equal(url.hostname, 'jira.test')
    if (url.pathname === '/test-host')
      return r.fulfill({
        contentType: 'text/html',
        body: '<iframe width="850" height="950" src="/app/index.html"></iframe>',
      })
    if (!/^\/app\/(index\.html|assets\/[a-zA-Z0-9_.-]+)$/.test(url.pathname))
      return r.abort()
    return r.fulfill({ path: 'dist/' + url.pathname.slice(5) })
  })
  const fields = JSON.parse(
    execFileSync(process.execPath, ['tools-demo.mjs'], { encoding: 'utf8' }),
  )
  assert.equal(fields.length, requests.length)
  const issues = fields.map((f, i) => ({
    id: String(i + 1),
    key: 'AUTO-' + (i + 1),
    fields: {
      ...f,
      priority: { name: f.priority },
      issuelinks: [
        { outwardIssue: { id: String(i + 31), key: 'AUTO-' + (i + 31) } },
      ],
    },
  }))
  await p.addInitScript((issues) => {
    const variant = location.search.slice(1)
    window.mode = variant
    window.__bridge = {
      callBridge: async (method, args) => {
        if (method === 'getContext')
          return {
            cloudId: 'abc-123',
            extension: { project: { id: '10203', key: 'AUTO' } },
          }
        if (method === 'navigate') {
          window.opened = args
          return true
        }
        if (method === 'fetchProduct') {
          if (window.mode === 'practice')
            return window.practiceApi(args.restPath, args.fetchRequestInit)
          console.log('mock:' + args.restPath)
          const post = args.restPath.endsWith('/comment')
          if (post && window.mode === 'ambiguous') throw Error('Lost response')
          if (post) window.comment = JSON.parse(args.fetchRequestInit.body).body
          const body = JSON.stringify(
            post
              ? { id: '712' }
              : args.restPath.endsWith('/comment/712')
                ? { id: '712', body: window.comment }
                : {
                    issues: window.mode === 'empty' ? [] : issues,
                  },
          )
          return {
            body,
            status:
              window.mode === 'deny' || (post && window.mode === 'denyWrite')
                ? 403
                : post
                  ? 201
                  : 200,
            statusText: 'OK',
            headers: { 'content-type': 'application/json' },
          }
        }
        if (method === 'openRovo') {
          console.log('mock:' + args.agentKey + ' ' + args.prompt)
          return true
        }
        if (method === 'invoke') {
          if (
            args.functionKey !== 'linked-defects' ||
            !['2', '3', '7'].includes(args.payload.issueId)
          )
            throw Error('Bad Graph call')
          window.graphCalls ??= []
          window.graphCalls.push(args.payload.issueId)
          if (window.mode === 'graphDenied')
            return { source: 'unavailable', items: [] }
          return {
            source: 'graph',
            items: [
              {
                key: 'AUTO-' + (30 + Number(args.payload.issueId)),
                type: 'Bug',
                summary: 'Display timeout',
                owner: args.payload.issueId === '2' ? 'Morgan' : 'Taylor',
              },
            ],
          }
        }
      },
    }
  }, issues)
  await p.goto('https://jira.test/test-host')
  const app = p.frameLocator('iframe')
  const button = (name) => app.getByRole('button', { name, exact: true })
  await app.getByText('AUTO · 30 Jira requests').waitFor()
  await app.getByText('AUTO-32 · Morgan').waitFor()
  const frame = p.frames().find((f) => f.url().includes('/app/'))
  const capture = async (name) => {
    await frame.evaluate(() => document.fonts.ready)
    assert.deepEqual(
      await frame.evaluate(() =>
        [
          ...document.querySelectorAll(
            'html,nav .wrap,.scroll,.title,.rovo,.commands,.summary,.stress,.diff,article',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className),
      ),
      [],
    )
    if (process.env.CAPTURE)
      await p.locator('iframe').screenshot({ path: 'dist/' + name + '.png' })
  }
  await capture('jira')
  assert.equal(await app.locator('.block').count(), 24)
  await button('Load Jira').click()
  await button('Cancel').click()
  await button('Remove VX-01').click()
  await app.getByText('4 affected', { exact: false }).waitFor()
  await app
    .locator('.risk')
    .getByText('AUTO-33 · Taylor', { exact: false })
    .waitFor()
  assert.equal(await app.locator('.risk button').count(), 3)
  assert.deepEqual(await frame.evaluate(() => window.graphCalls), [
    '2',
    '3',
    '7',
  ])
  await capture('lost')
  await button('Restore for 20 min').click()
  await app.getByText('Still at risk: AUTO-3').waitFor()
  assert.equal(
    await app
      .locator('.risk')
      .getByText('AUTO-32 · Morgan', { exact: false })
      .count(),
    0,
  )
  await app
    .locator('.risk')
    .getByText('AUTO-33 · Taylor', { exact: false })
    .waitFor()
  const askWindow = async (value) => {
    const opened = p.waitForEvent('console', (m) =>
      m.text().startsWith('mock:drive-coordinator'),
    )
    await button('Ask Rovo ↗').click()
    await opened
    const prompt = calls.pop()
    assert.ok(
      prompt.includes(
        'projectId 10203, vehicleId VX-01 and window "' + value + '"',
      ),
    )
    assert.ok(
      prompt.includes(
        'Compare withdrawal with the selected ' + value + '-minute return',
      ),
    )
    if (value !== '20') assert.doesNotMatch(prompt, /20-minute return/)
  }
  await askWindow('20')
  await app.getByText('Save both tests · 35 min').click()
  await app.getByText('All original exclusive tests recovered.').waitFor()
  await app.locator('.rovo').getByText('VX-01 · 35 min · 09:00–09:35').waitFor()
  await askWindow('35')
  await capture('return35')
  await app.locator('.car').first().click()
  await app.getByLabel('Until').selectOption('25')
  await button('Save & replan').click()
  await askWindow('25')
  await button('Use original 45 min').click()
  await button('Compare').click()
  await app.getByText('Without VX-05').waitFor()
  await capture('compare')
  await button('Schedule').click()
  const opened = p.waitForEvent('console', (m) =>
    m.text().startsWith('mock:drive-coordinator'),
  )
  await button('Ask Rovo ↗').click()
  await opened
  assert.match(calls.pop(), /drive-coordinator .*projectId 10203/)
  await app.locator('.openGraph').click()
  await app.getByText('Owner · Morgan').waitFor()
  await button('Cancel').click()
  await app.locator('.car').nth(1).click()
  await app.getByLabel('Remove from fleet').check()
  await button('Save & replan').click()
  await app.getByText(/Custom fleet/).waitFor()
  assert.ok(await button('Ask Rovo ↗').isDisabled())
  await app.locator('.car').nth(1).click()
  await app.getByLabel('Remove from fleet').uncheck()
  await button('Save & replan').click()
  assert.ok(await button('Ask Rovo ↗').isEnabled())
  await app.locator('.block').first().click()
  await app.getByLabel('Duration').selectOption('50')
  await button('Save & replan').click()
  await app.locator('.queue').getByText('AUTO-2', { exact: true }).waitFor()
  assert.ok(await button('Ask Rovo ↗').isDisabled())
  await app.getByText(/Edited requests/).waitFor()
  await button('Load Jira').click()
  await button('Reload project').click()
  await app.getByText('AUTO-32 · Morgan').waitFor()
  assert.equal(calls.pop(), '/rest/api/3/search/jql')
  await button('Review plan').click()
  await app
    .locator('pre')
    .getByText(/AUTO-2/)
    .waitFor()
  const submit = button('Confirm & post to AUTO-1')
  assert.ok(await submit.isDisabled())
  for (const [offset, name] of ['Today', 'Tomorrow'].entries()) {
    await button(name).click()
    assert.equal(
      await app.getByLabel('Shift date').inputValue(),
      localDate(offset),
    )
    assert.ok(await submit.isEnabled())
  }
  await app.getByLabel('Shift date').fill('2026-12-19')
  await capture('proposal')
  await app.getByText('Close', { exact: true }).click()
  assert.deepEqual(calls, ['/rest/api/3/search/jql'])
  await button('Review plan').click()
  await submit.evaluate((el) => {
    el.click()
    el.click()
  })
  await app.getByText(/Proposal posted and verified/).waitFor()
  await capture('receipt')
  await button('Open comment 712').click()
  assert.equal(
    await frame.evaluate(() => window.opened.url),
    '/browse/AUTO-1?focusedCommentId=712',
  )
  await button('Review plan').click()
  await submit.click()
  await app.getByText(/Already posted/).waitFor()
  assert.deepEqual(calls, [
    '/rest/api/3/search/jql',
    '/rest/api/3/search/jql',
    '/rest/api/3/issue/AUTO-1/comment',
    '/rest/api/3/issue/AUTO-1/comment/712',
    '/rest/api/3/issue/AUTO-1/comment/712',
  ])
  await button('Load Jira').click()
  await frame.evaluate(() => {
    window.mode = 'deny'
  })
  await button('Reload project').click()
  await app.getByText(/403/).waitFor()
  assert.equal(await app.locator('.block').count(), 0)
  await frame.evaluate(() => {
    window.mode = 'empty'
  })
  await button('Load Jira').click()
  await app
    .getByText('No visible last-drive requests.', { exact: false })
    .waitFor()
  assert.equal(
    await app.getByText('Create a practice shift in this project').count(),
    1,
  )
  await capture('empty')
  await button('Explore sample data').click()
  await app.getByText('Sample data', { exact: true }).waitFor()
  await frame.evaluate(() => {
    window.mode = 'graphDenied'
  })
  await button('Load Jira').click()
  await app.getByText('Jira REST · AUTO-32', { exact: false }).waitFor()
  assert.equal(await app.getByText(/Morgan/).count(), 0)
  await app.locator('.openGraph').click()
  await app.getByText('Teamwork Graph unavailable', { exact: false }).waitFor()
  await button('Cancel').click()
  await button('Review plan').click()
  await app.getByLabel('Shift date').fill('2026-12-20')
  await frame.evaluate(() => {
    window.mode = 'denyWrite'
  })
  await submit.click()
  await app.getByText(/Jira returned 403/).waitFor()
  assert.equal(await app.locator('.block').count(), 24)
  await frame.evaluate(() => {
    window.mode = 'ambiguous'
  })
  const countPosts = () => calls.filter((x) => x.endsWith('/comment')).length
  const before = countPosts()
  for (let i = 0; i < 2; i++) {
    await button('Review plan').click()
    await submit.click()
    await app.getByText(/Delivery uncertain/).waitFor()
    assert.equal(countPosts(), before + 1)
  }
  // Rerender in a clean isolated project. No network requests leave the mock host.
  await frame.evaluate(() => {
    window.mode = 'practice'
  })
  await button('Load Jira').click()
  await button('Reload project').click()
  const start = button('Create a practice shift in this project')
  const confirm = button('Confirm 5 issues and 1 link')
  await start.click()
  await confirm.waitFor()
  assert.ok(await confirm.isDisabled())
  assert.equal(await app.locator('.onboard li').count(), 5)
  await capture('review')
  await button('Cancel').click()
  assert.equal(setup.writes.length, 0)
  await start.click()
  await app.getByRole('checkbox').check()
  // A concurrent tab holds the project lock. Confirmation must not write.
  await frame.evaluate(async () => {
    await new Promise((resolve) =>
      navigator.locks.request(
        'last-drive.practice.v1.abc-123.10203',
        () =>
          new Promise((release) => {
            window.releaseLock = release
            resolve()
          }),
      ),
    )
  })
  await confirm.click()
  await app.getByText(/already running in another tab/).waitFor()
  assert.equal(setup.writes.length, 0)
  await frame.evaluate(() => window.releaseLock())
  await button('Load Jira').click()
  await start.click()
  await app.getByRole('checkbox').check()
  await confirm.click()
  await app.getByText(/linked AUTO-5 to AUTO-2/).waitFor()
  assert.equal(setup.writes.length, 6)
  await button('Load Jira').click()
  await start.click()
  await app.getByText(/already attempted/).waitFor()
  assert.equal(setup.writes.length, 6)
  await app.getByText('Copy setup fields for manual creation').click()
  assert.match(
    await app.getByLabel('Practice issue fields').inputValue(),
    /ld-20-eu-42-h3-0-45/,
  )
  console.log(
    'Mock Forge iframe import, cancel and explicit confirmation passed.',
  )
} finally {
  await b.close()
}
