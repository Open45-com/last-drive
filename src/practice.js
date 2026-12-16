import { requests } from './sample.js'

export function jiraFields(job) {
  const config = [
    'ld',
    job.duration,
    job.region,
    job.software.replace('.', ''),
    job.hardware,
    job.start,
    job.end,
  ]
    .map((x) => (x === '*' ? 'any' : String(x).toLowerCase()))
    .join('-')
  return {
    summary: job.title,
    priority: ['', 'High', 'Medium', 'Low'][job.priority],
    labels: ['last-drive', config],
  }
}

const marker = 'last-drive-practice'
export const practice = [
  ...requests.slice(0, 4).map((job) => ({ ...jiraFields(job), type: 'Task' })),
  {
    type: 'Bug',
    summary: 'Display stays black after phone reconnect',
    priority: 'Medium',
    labels: [],
  },
].map((row) => ({
  ...row,
  summary: row.summary + ' [Last Drive practice]',
  labels: [...row.labels, marker],
}))

export const instructions =
  practice
    .map((row, i) =>
      [
        i + 1 + '. ' + row.type + ' · ' + row.priority,
        row.summary,
        'Labels: ' + row.labels.join(' '),
      ].join('\n'),
    )
    .join('\n\n') +
  '\n\nLink Bug 5 to Task 2 (CarPlay black screen) using Relates. Do not add last-drive to the Bug.'

const api = '/rest/api/3/'
const post = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})
const numberId = (value) =>
  typeof value === 'string' && /^\d{1,20}$/.test(value)
const validKey = (value) =>
  typeof value === 'string' && /^[A-Z][A-Z0-9_]*$/.test(value)
const stop = (message) => {
  throw new Error(message)
}
const permissions = ['BROWSE_PROJECTS', 'CREATE_ISSUES', 'LINK_ISSUES']

async function read(client, path, options) {
  let response
  try {
    response = await client.request(api + path, options)
  } catch {
    stop('Jira could not complete the setup checks.')
  }
  if (!response.ok) stop('Jira setup check failed (' + response.status + ').')
  try {
    return await response.json()
  } catch {
    stop('Jira returned an incomplete setup check.')
  }
}

export async function checkEmpty(client) {
  const id = String(client.id)
  if (!numberId(id) || !validKey(client.key))
    stop('Project identity unavailable.')
  const data = await read(
    client,
    'search/jql',
    post({
      jql:
        'project = ' +
        id +
        ' AND labels in ("last-drive", "last-drive-practice")',
      fields: ['summary'],
      maxResults: 1,
    }),
  )
  if (
    !Array.isArray(data?.issues) ||
    data.issues.length ||
    data.nextPageToken ||
    data.isLast === false
  )
    stop(
      'Tagged work exists or Jira could not verify an empty result. Load Jira to inspect it.',
    )
}

export async function inspectPractice(client) {
  await checkEmpty(client)
  const id = String(client.id)
  const rights = await read(
    client,
    'mypermissions?projectId=' + id + '&permissions=' + permissions.join(','),
  )
  if (
    !permissions.every((p) => rights.permissions?.[p]?.havePermission === true)
  )
    stop('You need Browse Projects, Create Issues and Link Issues permissions.')
  const linkTypes = await read(client, 'issueLinkType')
  const link = linkTypes.issueLinkTypes?.find((x) => x.name === 'Relates')
  if (!numberId(link?.id))
    stop('This project needs Jira issue linking and the Relates link type.')
  const meta = 'issue/createmeta/' + id + '/issuetypes'
  const types = await read(client, meta + '?maxResults=100')
  const configs = {}
  for (const name of ['Task', 'Bug']) {
    const type = (types.issueTypes || types.values || []).find(
      (x) => x.name === name && !x.subtask,
    )
    if (!numberId(type?.id))
      stop('A standard ' + name + ' issue type is required.')
    const page = await read(client, meta + '/' + type.id + '?maxResults=100')
    const fields = page.fields || page.values
    if (
      !Array.isArray(fields) ||
      page.isLast === false ||
      page.total > fields.length
    )
      stop('Incomplete create fields for ' + name + '.')
    const fieldId = (f) => f.fieldId || f.key
    const supported = ['project', 'issuetype', 'summary', 'priority', 'labels']
    if (
      fields.some(
        (f) =>
          f.required && !f.hasDefaultValue && !supported.includes(fieldId(f)),
      )
    )
      stop(name + ' has additional required fields. Use the manual guide.')
    for (const key of ['summary', 'labels', 'priority']) {
      const f = fields.find((f) => fieldId(f) === key)
      if (!Array.isArray(f?.operations) || !f.operations.includes('set'))
        stop(name + ' needs editable ' + key + '.')
    }
    const values =
      fields.find((f) => fieldId(f) === 'priority').allowedValues || []
    const priorities = {}
    for (const p of new Set(
      practice.filter((x) => x.type === name).map((x) => x.priority),
    )) {
      const priority = values.find((v) => v.name === p)
      if (!numberId(priority?.id)) stop(name + ' needs the ' + p + ' priority.')
      priorities[p] = priority.id
    }
    configs[name] = { id: type.id, priorities }
  }
  return { project: id, key: client.key, configs, link: link.id }
}

export function browserGuard(client) {
  const tenant = client.cloudId
  if (
    !/^[a-zA-Z0-9-]{1,64}$/.test(tenant || '') ||
    !globalThis.navigator?.locks?.request
  )
    stop('This browser cannot guard against duplicate setup.')
  const name = 'last-drive.practice.v1.' + tenant + '.' + client.id
  function check() {
    let value
    try {
      value = localStorage.getItem(name)
    } catch {
      stop('Browser storage is unavailable.')
    }
    if (value !== null)
      stop(
        'Setup was already attempted here. Check Jira for last-drive-practice before doing anything else.',
      )
  }
  return {
    check,
    run: (task) =>
      navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
        if (!lock) stop('Practice setup is already running in another tab.')
        check()
        return task(() => {
          try {
            localStorage.setItem(name, 'attempted')
            if (localStorage.getItem(name) !== 'attempted') throw Error()
          } catch {
            stop('Cannot save a duplicate guard. No issues were created.')
          }
        })
      }),
  }
}

// Only keys from successful creates in this invocation may be linked.
// An ambiguous response is terminal, even if no key has been acknowledged.
export async function createPractice({
  client,
  preview,
  confirmed,
  guard,
  onProgress = () => {},
}) {
  if (confirmed !== true || !preview)
    stop('Review and confirm the practice shift first.')
  return guard.run(async (mark) => {
    const current = await inspectPractice(client)
    if (JSON.stringify(current) !== JSON.stringify(preview))
      stop('Jira configuration changed. Review setup again.')
    await checkEmpty(client)
    const created = []
    let step = ''
    mark()
    try {
      for (const row of practice) {
        const { id, priorities } = current.configs[row.type]
        step = 'creating ' + row.summary
        const result = await client.request(
          api + 'issue',
          post({
            fields: {
              project: { id: current.project },
              issuetype: { id },
              summary: row.summary,
              labels: row.labels,
              priority: { id: priorities[row.priority] },
            },
          }),
        )
        if (result.status !== 201) throw Error()
        const { key } = await result.json()
        if (
          typeof key !== 'string' ||
          !key.startsWith(current.key + '-') ||
          !/^\d+$/.test(key.slice(current.key.length + 1)) ||
          created.includes(key)
        )
          throw Error()
        created.push(key)
        onProgress([...created])
      }
      step = 'linking ' + created[4] + ' to ' + created[1]
      const result = await client.request(
        api + 'issueLink',
        post({
          type: { name: 'Relates' },
          inwardIssue: { key: created[1] },
          outwardIssue: { key: created[4] },
        }),
      )
      if (result.status !== 201) throw Error()
      return { created, linked: true }
    } catch {
      return {
        created,
        linked: false,
        message:
          'Stopped while ' +
          step +
          '. Jira may have applied this step. Check the last-drive-practice label and link in Jira. No retries or deletions.',
      }
    }
  })
}
