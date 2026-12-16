import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
})
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } })
  p.setDefaultTimeout(4500)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (r.url().includes('/rest/api/')) errors.push(r.url())
  })
  const button = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const check = async (s) => p.getByText(s, { exact: false }).first().waitFor()
  await p.goto('http://127.0.0.1:5175/')
  await check('VX-01 leaves in 45 min')
  assert.equal(await p.locator('.block').count(), 24)
  await click('Remove VX-01')
  await check('4 affected')
  await check('Displaced')
  await click('Restore for 20 min')
  await check('Recovered')
  await check('VX-01 leaves in 20 min')
  await p.reload()
  await check('VX-01 leaves in 20 min')
  await click('Compare')
  await check('Same fleet')
  await click('Requests')
  await p.getByPlaceholder('Search ID or summary').fill('IVI-102')
  await p.locator('.queue button').click()
  await p.getByLabel('Duration').selectOption('25')
  await click('Save & replan')
  await p.locator('.queue').getByText('No slot').waitFor()
  await click('Review plan')
  await check('Jira publishing is disabled')
  assert.equal(await p.getByText(/Confirm & post/).count(), 0)
  await p.keyboard.press('Escape')
  await click('Reset')
  await click('Reset sample')
  await check('VX-01 leaves in 45 min')
  await p.locator('.car').nth(1).click()
  await p.getByLabel('Remove from fleet').check()
  await click('Save & replan')
  assert.equal(await p.locator('.lane').nth(2).locator('.block').count(), 0)
  await click('Reset')
  await click('Reset sample')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => document.fonts.ready)
  for (const view of ['Schedule', 'Requests', 'Compare']) {
    await click(view)
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      view + ' overflows',
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    'Desktop scenario, reset, edit, sample isolation and mobile layout passed.',
  )
} finally {
  await b.close()
}
