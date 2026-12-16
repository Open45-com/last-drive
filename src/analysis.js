import { schedule } from './engine.js'

export const assigned = (rows) => rows.filter((j) => j.at)
export const count = (rows) => assigned(rows).length
const unique = (rows) => assigned(rows).filter((j) => j.only)
export function compareFleets(cars, jobs) {
  const scenarios = [
    ['Current fleet', cars],
    ...cars
      .filter((c) => !c.off)
      .map((car) => [
        'Without ' + car.id,
        cars.map((c) => (c === car ? { ...c, off: true } : c)),
      ]),
  ]
  return scenarios.map(([name, vehicles]) => {
    const stats = (mode) => {
      const rows = schedule(vehicles, jobs, mode)
      return {
        total: count(rows),
        exclusive: unique(rows).length,
        p1: count(rows.filter((j) => j.priority === 1)),
      }
    }
    return { name, protect: stats('protect'), first: stats('first') }
  })
}

// Test every five-minute return window. More time can change greedy ordering, so do not binary search.
export function returnPlan(cars, jobs, vehicleId = 'VX-01') {
  const car = cars.find((c) => c.id === vehicleId)
  if (!car) throw Error('Unknown vehicle')
  const run = (minutes) =>
    schedule(
      cars.map((c) =>
        c === car ? { ...car, start: 0, end: minutes || 45, off: !minutes } : c,
      ),
      jobs,
    )
  const original = run(45)
  const ids = original
    .filter((j) => j.only && j.choicesCar === vehicleId)
    .map((j) => j.id)
  const saved = (rows) =>
    assigned(rows)
      .filter((j) => ids.includes(j.id))
      .map((j) => j.id)
  const short = run(20)
  let minutes = null
  if (ids.length)
    for (let t = 5; t <= 45; t += 5) {
      if (
        saved(t === 20 ? short : t === 45 ? original : run(t)).length ===
        ids.length
      ) {
        minutes = t
        break
      }
    }
  return {
    ids,
    minutes,
    short: saved(short),
    withdrawn: count(run(0)),
    full: count(original),
    twenty: count(short),
  }
}
