import { fleet, requests } from './sample.js'
import { time } from './engine.js'

// Match the action's reference scenario. No browser draft data is sent to Rovo.
export function parseWindow(value, vehicleId) {
  if (value === 'withdrawn' || value === 'original') return value
  if (typeof value !== 'number' && typeof value !== 'string')
    throw Error('Invalid vehicle window.')
  const minutes = Number(value)
  if (
    String(minutes) !== String(value) ||
    !Number.isInteger(minutes) ||
    minutes % 5 !== 0 ||
    minutes < 5 ||
    minutes > 45 ||
    (vehicleId !== 'VX-01' && minutes !== 20)
  )
    throw Error(
      'Use original, withdrawn or a supported five-minute return window.',
    )
  return String(minutes)
}

export function rovoScenario(cars, jobs, saved = requests) {
  const custom =
    cars.length !== fleet.length ||
    cars.some((car, i) => {
      const ref = fleet[i]
      return (
        ['id', 'region', 'software', 'hardware', 'start'].some(
          (k) => car[k] !== ref[k],
        ) ||
        (i === 0
          ? !Number.isInteger(car.end) ||
            car.end < 5 ||
            car.end > 45 ||
            car.end % 5 !== 0
          : car.end !== ref.end || !!car.off !== !!ref.off)
      )
    })
  if (custom)
    return {
      blocked: 'Custom fleet. Restore the reference vehicles to ask Rovo.',
    }
  const fields = [
    'id',
    'title',
    'priority',
    'duration',
    'region',
    'software',
    'hardware',
    'start',
    'end',
  ]
  if (
    jobs.length !== saved.length ||
    jobs.some((j, i) => fields.some((k) => j[k] !== saved[i][k]))
  )
    return {
      blocked: 'Edited requests. Reload Jira or reset the sample to ask Rovo.',
    }
  const car = cars[0]
  const window = car.off
    ? 'withdrawn'
    : car.end === 45
      ? 'original'
      : parseWindow(car.end, car.id)
  return {
    window,
    label: car.off
      ? 'VX-01 withdrawn'
      : 'VX-01 · ' + car.end + ' min · 09:00–' + time(car.end),
  }
}

export function rovoPrompt(project, scenario) {
  if (!scenario.window || scenario.blocked)
    throw Error('Draft unavailable to Rovo.')
  const baseline =
    scenario.window === 'original'
      ? 'Describe the original 45-minute plan.'
      : scenario.window === 'withdrawn'
        ? 'Compare the original 45-minute plan with withdrawal.'
        : 'Compare withdrawal with the selected ' +
          scenario.window +
          '-minute return. Use stillMissingFromOriginal only for tests still missing versus the original 45 minutes.'
  return (
    'Use explain-test with projectId ' +
    project +
    ', vehicleId VX-01 and window "' +
    scenario.window +
    '". ' +
    baseline +
    ' Report scheduledBefore and scheduledAfter. Only newlyUnassigned are new losses. Keep alreadyUnassigned separate. List moved and recovered keys. State which exclusive tests fit this selected window. Exclude unsaved edits. Use only the returned reference-fleet results.'
  )
}
