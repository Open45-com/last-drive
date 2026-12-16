import { slot, verify, validate } from './engine.js'

export class EmptyProject extends Error {}

export async function loadProject(request, projectId) {
  if (!/^\d+$/.test(String(projectId)))
    throw Error('Open Last Drive in a Jira project.')
  const response = await request('/rest/api/3/search/jql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jql:
        'project = ' + projectId + ' AND labels = last-drive ORDER BY key ASC',
      fields: ['summary', 'labels', 'priority', 'issuelinks'],
      maxResults: 100,
    }),
  })
  if (!response.ok)
    throw Error(
      'Jira search failed (' + response.status + '). Check project access.',
    )
  const data = await response.json()
  if (data.nextPageToken || data.isLast === false)
    throw Error('Too many requests. Narrow the last-drive label to one page.')
  if (!Array.isArray(data?.issues))
    throw Error('Jira did not return a request list.')
  if (!data.issues.length)
    throw new EmptyProject(
      'No visible last-drive requests. Check the labels and your Browse Projects permission.',
    )
  const jobs = data.issues.map(({ key: id, fields: f, id: issueId }) => {
    const labels = (f?.labels || []).filter((v) => v.startsWith('ld-'))
    const m = /^ld-(\d+)-(eu|us|any)-(41|42|any)-(h2|h3|any)-(\d+)-(\d+)$/.exec(
      labels[0],
    )
    if (!m || labels.length !== 1 || !/^[A-Z][A-Z0-9_]*-\d+$/.test(id))
      throw Error('Check the ld- configuration label on ' + id)
    const [, d, r, s, h, a, b] = m
    const value = (x) => (x === 'any' ? '*' : x.toUpperCase())
    const priority = { Highest: 1, High: 1, Medium: 2, Low: 3, Lowest: 3 }[
      f.priority?.name
    ]
    if (!priority) throw Error('Unsupported Jira priority on ' + id)
    return {
      id,
      title: f.summary,
      issueId,
      fallback: (f.issuelinks || [])
        .flatMap((link) => {
          const x = link.inwardIssue || link.outwardIssue
          return x?.key
            ? [
                {
                  key: x.key,
                  type: x.fields?.issuetype?.name || 'Linked issue',
                  summary: x.fields?.summary || '',
                  owner: x.fields?.assignee?.displayName || 'Owner unavailable',
                },
              ]
            : []
        })
        .slice(0, 5),
      links: (f.issuelinks || [])
        .map((link) => (link.inwardIssue || link.outwardIssue)?.id)
        .filter(Boolean),
      priority,
      duration: +d,
      region: value(r),
      software: s === 'any' ? '*' : '4.' + s[1],
      hardware: value(h),
      start: +a,
      end: +b,
    }
  })
  validate([], jobs)
  return jobs
}

export function proposal(rows, date) {
  return [
    'Last Drive · Proposed test plan · ' +
      date +
      ' · 09:00–11:00 site local time',
    ...rows.map(
      (j) =>
        j.id +
        ' · P' +
        j.priority +
        ' · ' +
        (j.at ? slot(j.at) : j.status + ' — ' + j.reason),
    ),
  ].join('\n')
}

export async function publish({
  request,
  confirmed,
  target,
  imported,
  cars,
  rows,
  date,
}) {
  if (
    confirmed !== true ||
    !imported?.includes(target) ||
    !rows.length ||
    rows.some((j) => !imported.includes(j.id)) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  )
    throw Error('Confirm an imported Jira plan first.')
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
  const response = await request(
    '/rest/api/3/issue/' + encodeURIComponent(target) + '/comment',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: { type: 'doc', version: 1, content } }),
    },
  )
  if (!response.ok)
    throw Error(
      'Jira returned ' + response.status + '. Check the issue before retrying.',
    )
}
