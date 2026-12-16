import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Serve a fake iframe parent and substitute the bridge only in this test browser.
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
  await p.route('**/test-host', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: '<iframe width="1100" height="760" src="/"></iframe>',
    }),
  )
  await p.route('**/@forge_bridge.js*', (r) =>
    r.fulfill({
      contentType: 'application/javascript',
      body: `
 export const view={getContext:async()=>({extension:{project:{id:'10001'}}})}
 export async function requestJira(path){
  console.log('mock:'+path)
  return {ok:true,json:async()=>({issues:[{key:'CAR-7',fields:{summary:'Test display',labels:['last-drive','ld-20-eu-42-h3-0-45'],priority:{name:'High'}}}]})}
 }
 export default {view,requestJira}
 `,
    }),
  )
  await p.goto('http://127.0.0.1:5175/test-host')
  const app = p.frameLocator('iframe')
  const button = (name) => app.getByRole('button', { name, exact: true })
  await button('Load Jira').click()
  await app.getByText('Jira draft', { exact: true }).waitFor()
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
