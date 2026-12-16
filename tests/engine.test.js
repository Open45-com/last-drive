import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet, requests } from '../src/sample.js'
import { schedule, changes, verify, withdraw } from '../src/engine.js'
import { simulate } from '../src/index.js'
const plan = (rows) => rows.flatMap((j) => (j.at ? [j.at] : []))
const original = schedule(fleet, requests)
const off = fleet.map((c, i) => (i ? c : { ...c, off: true }))

test('identical inputs, both strategies valid, baseline displaces navigation', () => {
  const base = schedule(fleet, requests, 'first')
  assert.equal(plan(original).length, 23)
  assert.equal(plan(base).length, 22)
  assert.equal(base[2].status, 'Tradeoff')
  assert.equal(original[2].at.car, 'VX-01')
  assert.equal(original[0].at.car, 'VX-02')
  assert.deepEqual(schedule(fleet, [...requests].reverse()).reverse(), original)
})
test('withdrawal separates eligibility, movement and displacement without mutation', async () => {
  const snapshot = JSON.stringify([fleet, requests, original])
  const delta = withdraw(fleet, requests, 'VX-01')
  assert.deepEqual(
    delta.map((d) => [d.id, d.kind]),
    [
      ['IVI-102', 'Lost eligibility'],
      ['IVI-103', 'Lost eligibility'],
      ['IVI-104', 'Moved'],
      ['IVI-107', 'Displaced'],
    ],
  )
  assert.deepEqual(
    (await simulate({ projectId: 'sample', vehicleId: 'VX-01' })).changes,
    delta,
  )
  await assert.rejects(simulate({ projectId: 'sample', vehicleId: 'unknown' }))
  assert.equal(JSON.stringify([fleet, requests, original]), snapshot)
})
test('20 minutes recovers only CarPlay, including exact end boundary', () => {
  const restored = schedule(
    fleet.map((c, i) => (i ? c : { ...c, end: 20 })),
    requests,
  )
  assert.deepEqual(
    changes(schedule(off, requests), restored).map((d) => d.id),
    ['IVI-102'],
  )
  assert.equal(restored[1].at.end, 20)
  assert.equal(restored[2].status, 'No slot')
})
test('configuration, finite windows and contention have distinct explanations', () => {
  assert.match(original[24].reason, /No vehicle matches/)
  assert.match(original[25].reason, /continuous minutes/)
  assert.match(schedule(off, requests)[6].reason, /overlap IVI-/)
  assert.match(schedule(off, requests)[1].reason, /removed/)
  assert.equal(plan(schedule([], requests)).length, 0)
})
test('invalid inputs and adversarial allocations are rejected', () => {
  const a = original[1].at
  for (const bad of [
    { ...a, start: -5, end: 15 },
    { ...a, car: 'VX-02' },
    { ...a, end: 19 },
    { ...a, start: 30, end: 50 },
    { ...a, start: 1, end: 21 },
  ]) {
    assert.throws(() => verify(fleet, requests, [bad]))
  }
  assert.throws(() => verify(off, requests, [a]))
  assert.throws(() => verify(fleet, requests, [a, a]))
  assert.throws(() =>
    verify(fleet, requests, [a, { ...original[2].at, start: 15, end: 30 }]),
  )
  assert.throws(() => schedule(fleet, [requests[0], requests[0]]))
  for (const duration of [0, 4, -5, NaN])
    assert.throws(() => schedule(fleet, [{ ...requests[0], duration }]))
})
test('independent overlap and compatibility checks across 100 seeded fleet variations', () => {
  let seed = 123
  const rand = (n) => {
    seed = (seed * 16807) % 2147483647
    return seed % n
  }
  for (let k = 0; k < 100; k++) {
    const cars = fleet.map((c) => ({
      ...c,
      off: rand(5) === 0,
      start: rand(6) * 5,
      end: 60 + rand(13) * 5,
    }))
    const jobs = requests.map((j) => ({
      ...j,
      duration: (1 + rand(9)) * 5,
      priority: 1 + rand(3),
    }))
    for (const mode of ['first', 'protect']) {
      const used = new Set()
      for (const j of schedule(cars, jobs, mode)) {
        if (!j.at) {
          assert.ok(j.reason)
          continue
        }
        const { car, start, end } = j.at,
          c = cars.find((x) => x.id === car)
        assert.ok(
          !c.off &&
            start >= c.start &&
            start >= j.start &&
            end <= c.end &&
            end <= j.end &&
            end - start === j.duration,
        )
        for (const key of ['software', 'hardware', 'region'])
          assert.ok(j[key] === '*' || j[key] === c[key])
        for (let t = start; t < end; t += 5) {
          const key = car + '/' + t
          assert.ok(!used.has(key))
          used.add(key)
        }
      }
    }
  }
})
