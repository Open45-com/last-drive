import { schedule, changes } from './engine.js'

// Keep the initial bookings fixed as the comparison set, even if eligibility changes.
export function windowsFor(cars, jobs, id) {
  const car = cars.find((c) => c.id === id && !c.off)
  if (!car) throw Error('Choose an available vehicle.')
  const original = schedule(cars, jobs)
  const booked = original.filter((j) => j.at)
  const results = []
  for (let minutes = 0; minutes <= car.end - car.start; minutes += 5) {
    const vehicle = minutes
      ? { ...car, end: car.start + minutes }
      : { ...car, off: true }
    const rows = schedule(
      cars.map((c) => (c === car ? vehicle : c)),
      jobs,
    )
    const keys = new Set(rows.filter((j) => j.at).map((j) => j.id))
    const missing = booked.filter((j) => !keys.has(j.id))
    const delta = changes(original, rows)
    results.push({
      rows,
      minutes,
      vehicle,
      total: keys.size,
      missing,
      moved: delta.filter((d) => d.kind === 'Moved'),
      added: delta.filter((d) => d.kind === 'Recovered'),
    })
  }
  const lost = results[0].missing
  const critical = lost.filter((j) => j.priority === 1 || j.only)
  const goal = critical.length ? critical : lost
  const best = results.find(
    (r) =>
      (critical.length || !r.missing.length) &&
      !r.missing.some((j) => j.only || j.priority === 1),
  )
  return { results, best, goal, critical, booked }
}
