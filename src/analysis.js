import { schedule, comparePlans, coverage } from './engine.js'

export const assigned = (rows) => rows.filter((j) => j.at)
export const count = (rows) => assigned(rows).length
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
    const { selected, first, useFirst } = comparePlans(vehicles, jobs)
    return {
      name,
      protect: coverage(selected),
      first: coverage(first),
      useFirst,
    }
  })
}

// Test every five-minute return window. More time can change greedy ordering, so do not binary search.
export function returnPlan(
  cars,
  jobs,
  vehicleId = 'VX-01',
  includeBaseline = false,
) {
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
    ...(includeBaseline
      ? { baseline: assigned(original).map((j) => j.id) }
      : {}),
    minutes,
    short: saved(short),
    withdrawn: count(run(0)),
    full: count(original),
    twenty: count(short),
  }
}
