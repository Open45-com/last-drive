import { verify } from './engine.js'
import { loadProject, proposal } from './jira.js'

export function validDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000')
  )
    return false
  const date = new Date(value + 'T00:00:00Z')
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}
export function localDate(offset = 0, now = new Date()) {
  const day = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
    12,
  )
  return [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-')
}

// Hash the destination and exact visible message, never persist request text.
export async function deliveryGuard(cloudId, projectId, target, message) {
  if (
    !cloudId ||
    !globalThis.crypto?.subtle ||
    !globalThis.navigator?.locks?.request
  )
    throw Error('Duplicate protection unavailable. No comment sent.')
  const data = new TextEncoder().encode(
    JSON.stringify([cloudId, String(projectId), target, message]),
  )
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  const key =
    'last-drive.proposal.v1.' +
    Array.from(digest, (n) => n.toString(16).padStart(2, '0')).join('')
  return (task) =>
    navigator.locks.request(key, { ifAvailable: true }, async (lock) => {
      if (!lock)
        throw Error(
          'This proposal is being checked in another tab. No duplicate sent.',
        )
      const store = (value) => {
        if (value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
        if (localStorage.getItem(key) !== value)
          throw Error('Browser storage unavailable.')
      }
      let marker
      try {
        marker = localStorage.getItem(key)
      } catch {
        throw Error('Browser storage unavailable. No comment sent.')
      }
      return task(marker, store)
    })
}

function snapshot(jobs) {
  return JSON.stringify(
    jobs
      .map((j) => [
        j.id,
        j.issueId,
        j.title,
        j.priority,
        j.duration,
        j.region,
        j.software,
        j.hardware,
        j.start,
        j.end,
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}
function matches(body, message) {
  if (
    body?.type !== 'doc' ||
    body.version !== 1 ||
    !Array.isArray(body.content)
  )
    return false
  const lines = message.split('\n')
  return (
    lines.length === body.content.length &&
    body.content.every(
      (p, i) =>
        p.type === 'paragraph' &&
        Array.isArray(p.content) &&
        p.content.every(
          (x) => x.type === 'text' && typeof x.text === 'string',
        ) &&
        p.content.map((x) => x.text).join('') === lines[i],
    )
  )
}
const idPattern = /^[1-9]\d{0,19}$/
async function bounded(operation) {
  let timer
  try {
    return await Promise.race([
      operation(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Request timed out.')), 15000)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export async function publish({
  request,
  confirmed,
  target,
  imported,
  saved,
  projectId,
  cloudId,
  cars,
  rows,
  date,
  guard = deliveryGuard,
}) {
  if (
    confirmed !== true ||
    !imported?.includes(target) ||
    !Array.isArray(saved) ||
    !rows.length ||
    !/^[A-Z][A-Z0-9_]*-\d+$/.test(target) ||
    !saved.some((j) => j.id === target) ||
    rows.length !== saved.length ||
    rows.some(
      (j) =>
        !imported.includes(j.id) || !saved.some((orig) => orig.id === j.id),
    ) ||
    !validDate(date)
  )
    throw Error(
      'Confirm an imported Jira plan and a valid calendar date first.',
    )
  verify(
    cars,
    rows,
    rows.flatMap((j) => (j.at ? [j.at] : [])),
  )
  const message = proposal(rows, date)
  if (message.length > 30000) throw Error('Plan exceeds comment limit.')
  const content = message
    .split('\n')
    .map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] }))
  const path = '/rest/api/3/issue/' + target + '/comment'
  const run = await guard(cloudId, projectId, target, message)
  return run(async (previous, store) => {
    let id = previous
    const uncertain = {
      target,
      state: 'unknown',
      text:
        'Delivery uncertain. Check ' +
        target +
        ' in Jira. This browser has blocked a repeat of this proposal.',
    }
    if (previous === null) {
      let latest
      try {
        latest = await bounded(() => loadProject(request, projectId))
      } catch {
        throw Error(
          'Could not recheck the original Jira requests. Nothing sent. Reload Jira before reviewing again.',
        )
      }
      if (snapshot(latest) !== snapshot(saved))
        throw Error(
          'Jira requests changed since import. Nothing sent. Reload Jira and review the updated plan.',
        )
      try {
        store('pending')
      } catch {
        throw Error('Cannot save duplicate protection. Nothing sent.')
      }
      let response
      try {
        response = await bounded(() =>
          request(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              body: { type: 'doc', version: 1, content },
            }),
          }),
        )
      } catch {
        return uncertain
      }
      if ([400, 401, 403, 404, 413, 422].includes(response.status)) {
        store(null)
        throw Error(
          'Jira returned ' +
            response.status +
            '. Comment rejected. Check permissions and the destination.',
        )
      }
      if (!response.ok) return uncertain
      try {
        id = String((await bounded(() => response.json())).id)
      } catch {
        return uncertain
      }
      if (!idPattern.test(id)) return uncertain
      try {
        store(id)
      } catch {
        /* The pending marker still blocks reposting. */
      }
    }
    if (!idPattern.test(id)) return uncertain
    const receipt = {
      target,
      id,
      state: 'unverified',
      text:
        'Jira returned comment ' +
        id +
        ' on ' +
        target +
        ', but its contents could not be verified. Check the comment. No repost.',
    }
    try {
      const actual = await bounded(async () => {
        const result = await request(path + '/' + id, { method: 'GET' })
        return result.ok ? result.json() : null
      })
      if (String(actual?.id) !== id || !matches(actual.body, message))
        return receipt
      return {
        target,
        id,
        state: 'verified',
        text:
          (previous
            ? 'Already posted. Verified'
            : 'Proposal posted and verified on') +
          ' ' +
          target +
          ' · ' +
          date +
          '. No vehicles reserved.',
      }
    } catch {
      return receipt
    }
  })
}
