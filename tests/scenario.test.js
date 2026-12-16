import assert from 'node:assert/strict'
import test from 'node:test'
import { fleet, requests } from '../src/sample.js'
import { schedule, time } from '../src/engine.js'
import { explain, analyze } from '../src/index.js'
import { rovoScenario, rovoPrompt } from '../src/scenario.js'

const input = { projectId: 'sample', vehicleId: 'VX-01' }
const carsAt = (end) => fleet.map((c, i) => (i ? c : { ...c, end }))
const booked = (cars) =>
  schedule(cars, requests)
    .filter((j) => j.at)
    .map((j) => j.id)
const off = fleet.map((c, i) => (i ? c : { ...c, off: true }))
const withdrawn = booked(off)
const original = booked(fleet)

test('every five-minute VX-01 return uses withdrawal as the baseline and the selected end time', async () => {
  for (let m = 5; m <= 45; m += 5) {
    const selected = booked(carsAt(m))
    const result = await explain({ ...input, window: String(m) })
    assert.equal(result.window, String(m))
    assert.equal(result.selectedWindow, '09:00–' + time(m))
    assert.equal(result.baseline, 'withdrawn')
    assert.equal(result.scheduledBefore, withdrawn.length)
    assert.equal(result.scheduledAfter, selected.length)
    assert.deepEqual(
      result.recovered,
      selected.filter((id) => !withdrawn.includes(id)),
    )
    assert.deepEqual(
      result.stillMissingFromOriginal,
      original.filter((id) => !selected.includes(id)),
    )
    const scenario = rovoScenario(carsAt(m), requests)
    assert.equal(scenario.window, m === 45 ? 'original' : String(m))
    assert.ok(
      rovoPrompt('sample', scenario).includes(
        'window "' + scenario.window + '"',
      ),
    )
  }
  const full = await explain({ ...input, window: 'original' })
  assert.equal(full.scheduledBefore, full.scheduledAfter)
  assert.deepEqual(full.recovered, [])
  assert.equal(rovoScenario(off, requests).window, 'withdrawn')
})
test('35-minute return recovers both exclusive requests but still misses a displaced test', async () => {
  const result = await explain({ ...input, window: 35 })
  assert.deepEqual(result.exclusiveScheduled, ['IVI-102', 'IVI-103'])
  assert.deepEqual(result.stillMissingFromOriginal, ['IVI-107'])
  assert.equal(result.selectedSlots[1].slot, 'VX-01 · 09:20–09:35')
  assert.deepEqual([result.scheduledBefore, result.scheduledAfter], [21, 23])
  assert.doesNotMatch(
    rovoPrompt('sample', rovoScenario(carsAt(35), requests)),
    /20-minute|window "original"/,
  )
})
test('custom drafts cannot generate a reference prompt and invalid actions fail before Jira access', async () => {
  for (const edits of [
    [0, { start: 5 }],
    [0, { hardware: 'H2' }],
    [0, { end: 50 }],
    [1, { off: true }],
    [3, { software: '4.2' }],
  ]) {
    const scenario = rovoScenario(
      fleet.map((c, i) => (i === edits[0] ? { ...c, ...edits[1] } : c)),
      requests,
    )
    assert.match(scenario.blocked, /Custom fleet/)
    assert.throws(() => rovoPrompt('sample', scenario))
  }
  assert.ok(
    rovoScenario(
      fleet,
      requests.map((j) => ({ ...j, duration: 5 })),
    ).blocked,
  )
  let called = false
  for (const window of [
    0,
    4,
    12,
    50,
    '35 min',
    '035',
    null,
    undefined,
    {},
    [35],
  ]) {
    await assert.rejects(
      analyze({ ...input, projectId: '10203', window }, () => {
        called = true
      }),
      /window/,
    )
  }
  assert.equal(called, false)
})
