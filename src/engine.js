const fields = ['region', 'software', 'hardware']
const tick = (n) => Number.isInteger(n) && n >= 0 && n <= 120 && n % 5 === 0
export const time = (n) =>
  String(9 + Math.floor(n / 60)).padStart(2, '0') +
  ':' +
  String(n % 60).padStart(2, '0')
export const slot = (a) =>
  a ? a.car + ' · ' + time(a.start) + '–' + time(a.end) : 'Unassigned'

export function validate(cars, jobs) {
  for (const list of [cars, jobs]) {
    if (new Set(list.map((x) => x.id)).size !== list.length)
      throw Error('Duplicate ID')
    for (const x of list) {
      if (!x.id || !tick(x.start) || !tick(x.end) || x.start >= x.end)
        throw Error('Use a valid window between 09:00 and 11:00.')
      if (!fields.every((k) => typeof x[k] === 'string' && x[k]))
        throw Error('Missing configuration')
    }
  }
  for (const j of jobs)
    if (
      !j.title?.trim() ||
      !tick(j.duration) ||
      !j.duration ||
      ![1, 2, 3].includes(j.priority)
    )
      throw Error('Check title, priority and duration.')
}

const compatible = (c, j) => fields.every((k) => j[k] === '*' || j[k] === c[k])
const overlaps = (a, b) => a.car === b.car && a.start < b.end && b.start < a.end

function options(cars, j) {
  const matches = cars.filter((c) => compatible(c, j))
  const choices = []
  for (const c of matches) {
    if (c.off) continue
    for (
      let start = Math.max(c.start, j.start);
      start + j.duration <= Math.min(c.end, j.end);
      start += 5
    )
      choices.push({ id: j.id, car: c.id, start, end: start + j.duration })
  }
  const configs = matches
    .map(
      (c) =>
        c.id + ' ' + (c.off ? 'removed' : time(c.start) + '–' + time(c.end)),
    )
    .join(', ')
  const reason = matches.length
    ? 'Need ' +
      j.duration +
      ' continuous minutes within ' +
      time(j.start) +
      '–' +
      time(j.end) +
      '. Matching fleet: ' +
      configs +
      '.'
    : 'No vehicle matches ' +
      fields.map((k) => (j[k] === '*' ? 'any ' + k : j[k])).join(' / ') +
      '.'
  return {
    ...j,
    choices,
    choicesCar: choices[0]?.car,
    only: new Set(choices.map((a) => a.car)).size === 1,
    reason,
  }
}

export function verify(cars, jobs, plan) {
  validate(cars, jobs)
  const seen = new Set()
  for (const [i, a] of plan.entries()) {
    const j = jobs.find((x) => x.id === a.id),
      c = cars.find((x) => x.id === a.car)
    if (
      seen.has(a.id) ||
      !c ||
      c.off ||
      !j ||
      !compatible(c, j) ||
      !tick(a.start) ||
      a.end - a.start !== j.duration ||
      a.start < Math.max(j.start, c.start) ||
      a.end > Math.min(j.end, c.end) ||
      plan.slice(0, i).some((b) => overlaps(a, b))
    )
      throw Error('Invalid allocation for ' + a.id)
    seen.add(a.id)
  }
  return true
}

const byKey = new Intl.Collator('en', { numeric: true })
const earliest = (a, b) => a.start - b.start || a.car.localeCompare(b.car)

// Recover a single-vehicle test if one existing booking can move without dropping any work.
function repair(plan, sorted) {
  const booked = new Map(plan.map((a, i) => [a.id, i]))
  const jobs = new Map(sorted.map((j) => [j.id, j]))
  for (const j of sorted) {
    if (!j.only || booked.has(j.id)) continue
    for (const option of j.choices) {
      const conflicts = plan.filter((b) => overlaps(b, option))
      if (conflicts.length > 1) continue
      if (conflicts.length) {
        const old = conflicts[0]
        const replacement = jobs
          .get(old.id)
          .choices.filter(
            (a) =>
              !overlaps(a, option) &&
              !plan.some((b) => b !== old && overlaps(a, b)),
          )
          .sort(earliest)[0]
        if (!replacement) continue
        plan[booked.get(old.id)] = replacement
      }
      booked.set(j.id, plan.length)
      plan.push(option)
      break
    }
  }
}

function candidate(cars, jobs, details, mode) {
  const plan = []
  const sorted = [...details].sort(
    (a, b) =>
      a.priority - b.priority ||
      (mode === 'protect' &&
        (Number(b.only) - Number(a.only) ||
          a.choices.length - b.choices.length)) ||
      byKey.compare(a.id, b.id),
  )
  for (const j of sorted) {
    const free = j.choices.filter((a) => !plan.some((b) => overlaps(a, b)))
    free.sort(earliest)
    if (free.length) plan.push(free[0])
  }
  if (mode === 'protect') repair(plan, sorted)
  verify(cars, jobs, plan)
  return details.map(({ choices, reason, ...j }) => {
    const at = plan.find((a) => a.id === j.id)
    const blockers = plan
      .filter((a) => choices.some((b) => overlaps(a, b)))
      .map((a) => a.id)
    return {
      ...j,
      at,
      blockers: at ? [] : blockers,
      status: at ? 'Assigned' : choices.length ? 'Tradeoff' : 'No slot',
      reason: at
        ? slot(at)
        : choices.length
          ? 'Feasible times overlap ' + blockers.join(', ') + '.'
          : reason,
    }
  })
}

export function coverage(rows) {
  const booked = rows.filter((j) => j.at)
  return {
    p1: booked.filter((j) => j.priority === 1).length,
    exclusive: booked.filter((j) => j.only).length,
    total: booked.length,
  }
}

export function dominates(a, b) {
  const metrics = ['p1', 'exclusive', 'total']
  return metrics.every((k) => a[k] >= b[k]) && metrics.some((k) => a[k] > b[k])
}

export function comparePlans(cars, jobs) {
  validate(cars, jobs)
  const details = jobs.map((j) => options(cars, j))
  const first = candidate(cars, jobs, details, 'first')
  const scarce = candidate(cars, jobs, details, 'protect')
  const useFirst = dominates(coverage(first), coverage(scarce))
  return { first, scarce, selected: useFirst ? first : scarce, useFirst }
}

export function schedule(cars, jobs, mode = 'protect') {
  if (mode === 'first') {
    validate(cars, jobs)
    return candidate(
      cars,
      jobs,
      jobs.map((j) => options(cars, j)),
      'first',
    )
  }
  return comparePlans(cars, jobs).selected
}

export function changes(before, after) {
  return after.flatMap((j) => {
    const prev = before.find((b) => b.id === j.id)
    if (!prev || (slot(prev.at) === slot(j.at) && prev.status === j.status))
      return []
    return [
      {
        id: j.id,
        from: slot(prev.at),
        to: slot(j.at),
        kind:
          j.status === 'No slot'
            ? 'Lost eligibility'
            : !j.at
              ? prev.at
                ? 'Displaced'
                : 'Eligible again'
              : prev.at
                ? 'Moved'
                : 'Recovered',
      },
    ]
  })
}
export function withdraw(cars, jobs, id) {
  if (!cars.some((c) => c.id === id)) throw Error('Unknown vehicle')
  return changes(
    schedule(cars, jobs),
    schedule(
      cars.map((c) => (c.id === id ? { ...c, off: true } : c)),
      jobs,
    ),
  )
}
