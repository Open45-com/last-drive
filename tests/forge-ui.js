import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Run the packaged UI and real Forge SDK against a local, simulated Jira host.
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
})
try {
  const p = await b.newPage()
  p.setDefaultTimeout(5000)
  const calls = []
  p.on('console', (msg) => {
    if (msg.text().startsWith('mock:')) calls.push(msg.text().slice(5))
  })
  await p.route('**/*', async (r) => {
    const url = new URL(r.request().url())
    assert.equal(url.hostname, 'jira.test')
    if (url.pathname === '/test-host')
      return r.fulfill({
        contentType: 'text/html',
        body: '<iframe width="1100" height="760" src="/app/index.html"></iframe>',
      })
    if (!/^\/app\/(index\.html|assets\/[a-zA-Z0-9_.-]+)$/.test(url.pathname))
      return r.abort()
    return r.fulfill({ path: 'dist/' + url.pathname.slice(5) })
  })
  await p.addInitScript(() => {
    window.__bridge = {
      callBridge: async (method, args) => {
        if (method === 'getContext')
          return { cloudId: 'abc-123', extension: { project: { id: '10001' } } }
        if (method === 'fetchProduct') {
          console.log('mock:' + args.restPath)
          const body = JSON.stringify({
            issues: [
              {
                key: 'CAR-7',
                id: '10',
                fields: {
                  issuelinks: [{ outwardIssue: { id: '11' } }],
                  summary: 'Test display',
                  labels: ['last-drive', 'ld-20-eu-42-h3-0-45'],
                  priority: { name: 'High' },
                },
              },
            ],
          })
          return {
            body,
            status: 200,
            statusText: 'OK',
            headers: { 'content-type': 'application/json' },
          }
        }
        if (method === 'openRovo') {
          console.log('mock:' + args.agentKey + ' ' + args.prompt)
          return true
        }
        if (method === 'requestTeamworkGraph') {
          if (args.variables.id1 !== 'ari:cloud:jira:abc-123:issue/11')
            throw Error('Bad ARI')
          return {
            data: {
              item0: { key: 'CAR-7', issueType: { name: 'Task' } },
              item1: {
                key: 'CAR-8',
                issueType: { name: 'Bug' },
                summary: 'Display timeout',
                assignee: { name: 'Morgan' },
              },
            },
          }
        }
      },
    }
  })
  await p.goto('https://jira.test/test-host')
  const app = p.frameLocator('iframe')
  const button = (name) => app.getByRole('button', { name, exact: true })
  await button('Load Jira').click()
  await app.getByText('Jira draft', { exact: true }).waitFor()
  const opened = p.waitForEvent('console', (m) =>
    m.text().startsWith('mock:drive-coordinator'),
  )
  await app.getByText('Ask Rovo').click()
  await opened
  assert.match(calls.pop(), /drive-coordinator .*projectId 10001/)
  await app.locator('.block').click()
  await app.getByText('Owner · Morgan').waitFor()
  await button('Cancel').click()
  await button('Review plan').click()
  await app.locator('pre').getByText(/CAR-7/).waitFor()
  const submit = button('Confirm & post to CAR-7')
  assert.ok(await submit.isDisabled())
  await app.getByLabel('Shift date').fill('2026-12-19')
  await app.getByText('Close', { exact: true }).click()
  assert.deepEqual(calls, ['/rest/api/3/search/jql'])
  await button('Review plan').click()
  await submit.click()
  await app.getByText(/Proposal posted/).waitFor()
  assert.deepEqual(calls, [
    '/rest/api/3/search/jql',
    '/rest/api/3/issue/CAR-7/comment',
  ])
  console.log(
    'Mock Forge iframe import, cancel and explicit confirmation passed.',
  )
} finally {
  await b.close()
}
