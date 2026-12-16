import { parseWindow } from './scenario.js'
import { returnPlan, count } from './analysis.js'
import api, { route } from '@forge/api'
import { fleet, requests } from './sample.js'
import { changes, schedule, slot, time } from './engine.js'
import { loadProject } from './jira.js'

const jiraSearch = (_, options) =>
  api.asUser().requestJira(route`/rest/api/3/search/jql`, options)

export function transition(before, after) {
  const prior = new Map(before.map((j) => [j.id, j]))
  const keys = (predicate) =>
    after.filter((j) => predicate(prior.get(j.id), j)).map((j) => j.id)
  const newlyUnassigned = keys((a, b) => a.at && !b.at)
  const alreadyUnassigned = keys((a, b) => !a.at && !b.at)
  const moved = keys((a, b) => a.at && b.at && slot(a.at) !== slot(b.at))
  const recovered = keys((a, b) => !a.at && b.at)
  const scheduledBefore = count(before),
    scheduledAfter = count(after)
  return {
    summary:
      scheduledBefore +
      ' → ' +
      scheduledAfter +
      ' scheduled. Newly unassigned: ' +
      newlyUnassigned.length +
      (newlyUnassigned.length ? ' (' + newlyUnassigned.join(', ') + ')' : '') +
      '. ' +
      alreadyUnassigned.length +
      ' were already unassigned and remain so. ' +
      moved.length +
      ' moved. ' +
      recovered.length +
      ' recovered.',
    scheduledBefore,
    scheduledAfter,
    newlyUnassigned,
    alreadyUnassigned,
    moved,
    recovered,
  }
}

export async function analyze(
  { projectId, vehicleId, issueKey, window },
  request = jiraSearch,
) {
  const sample = projectId === 'sample'
  if (!sample && !/^\d+$/.test(projectId || ''))
    throw Error(
      'Specify the numeric Jira project ID or explicitly choose sample.',
    )
  if (!fleet.some((c) => c.id === vehicleId)) throw Error('Unknown vehicle')
  window = parseWindow(window, vehicleId)
  const isReturn = window !== 'original' && window !== 'withdrawn'
  const jobs = sample ? requests : await loadProject(request, projectId)
  const cars = fleet.map((c) =>
    c.id !== vehicleId || window === 'original'
      ? c
      : window === 'withdrawn'
        ? { ...c, off: true }
        : { ...c, end: c.start + Number(window) },
  )
  const original = schedule(fleet, jobs),
    rows = schedule(cars, jobs)
  const before = isReturn
    ? schedule(
        fleet.map((c) => (c.id === vehicleId ? { ...c, off: true } : c)),
        jobs,
      )
    : original
  const delta = transition(before, rows)
  const affected = changes(before, rows)
  const focus = issueKey
    ? rows.filter((j) => j.id === issueKey)
    : rows.filter((j) =>
        window === 'withdrawn' ? delta.newlyUnassigned.includes(j.id) : !j.at,
      )
  if (issueKey && !focus.length)
    throw Error('No matching visible test request.')
  const details = focus.slice(0, 10).map((j) => {
    const alternatives = []
    if (!j.at) {
      const prior = original.find((x) => x.id === j.id)
      if (prior.at)
        alternatives.push('Return to original fleet: ' + slot(prior.at))
      if (j.status === 'Tradeoff') {
        // A blocker may be removed only in a what-if. Verify the full replan.
        for (const other of rows
          .filter((x) => x.at && j.blockers.includes(x.id))
          .sort((a, b) => b.priority - a.priority)
          .slice(0, 8)) {
          const next = schedule(
            cars,
            jobs.filter((x) => x.id !== other.id),
          )
          const rescued = next.find((x) => x.id === j.id)
          if (rescued.at) {
            alternatives.push({
              defer: other.id,
              priority: other.priority,
              slot: slot(rescued.at),
              otherChanges: changes(rows, next)
                .filter((x) => x.id !== j.id)
                .slice(0, 5),
            })
            break
          }
        }
      }
    }
    return {
      id: j.id,
      status: j.status,
      reason: j.reason,
      duration: j.duration,
      priority: j.priority,
      required: [j.region, j.software, j.hardware],
      alternatives,
    }
  })
  const selectedCar = cars.find((c) => c.id === vehicleId)
  const recovery = vehicleId === 'VX-01' ? returnPlan(fleet, jobs) : undefined
  const selectedSlots = rows
    .filter((j) => j.at?.car === vehicleId)
    .map((j) => ({ id: j.id, slot: slot(j.at) }))
  return {
    ...delta,
    selectedWindow: selectedCar.off
      ? 'withdrawn'
      : time(selectedCar.start) + '–' + time(selectedCar.end),
    baseline: isReturn ? 'withdrawn' : 'original',
    selectedSlots,
    exclusiveScheduled: recovery?.ids.filter((id) =>
      selectedSlots.some((s) => s.id === id),
    ),
    stillMissingFromOriginal: transition(original, rows).newlyUnassigned,
    comparison: isReturn
      ? 'withdrawn to ' + window + '-minute return'
      : window === 'withdrawn'
        ? 'original to withdrawn'
        : 'original unchanged',
    source: sample
      ? 'Synthetic sample'
      : 'Jira project ' + projectId + ' · visible last-drive requests',
    fleet: 'Reference vehicles only, unsaved UI edits excluded',
    vehicleId,
    window,
    recovery,
    scheduled: rows.filter((j) => j.at).length,
    total: rows.length,
    changes: affected.slice(0, 30),
    changeCount: affected.length,
    details,
    detailCount: focus.length,
  }
}
export const simulate = (payload) =>
  analyze({ ...payload, window: 'withdrawn' })
export const explain = (payload) => analyze(payload)
