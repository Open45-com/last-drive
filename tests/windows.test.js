import test from 'node:test'
import assert from 'node:assert/strict'
import { fleet, requests } from '../src/sample.js'
import { windowsFor } from '../src/windows.js'
import { schedule } from '../src/engine.js'
test('Recovery keeps original critical bookings across every vehicle and honors late starts', () => {
  for (const car of fleet) {
    const { best, results, booked } = windowsFor(fleet, requests, car.id)
    assert.equal(results.at(-1).total, booked.length)
    assert.equal(results[0].vehicle.off, true)
    assert.equal(best.vehicle.start, car.start)
    assert.equal(
      best.missing.some((j) => j.only || j.priority === 1),
      false,
    )
    if (car.id === 'VX-01') assert.equal(best.minutes, 35)
    for (const r of results) {
      const next = schedule(
        fleet.map((c) => (c === car ? r.vehicle : c)),
        requests,
      )
      assert.equal(next.filter((j) => j.at).length, r.total)
      assert.deepEqual(
        r.missing.map((j) => j.id),
        booked
          .filter((j) => !next.find((k) => k.id === j.id).at)
          .map((j) => j.id),
      )
    }
  }
})
