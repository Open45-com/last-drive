// Serialized into the isolated iframe by the browser test. No tenant calls.
export function practiceHost() {
  const rights = ['BROWSE_PROJECTS', 'CREATE_ISSUES', 'LINK_ISSUES']
  const fields = ['summary', 'labels', 'priority'].map((fieldId) => ({
    fieldId,
    operations: ['set'],
    allowedValues: [
      { name: 'High', id: '2' },
      { name: 'Medium', id: '3' },
    ],
  }))
  const host = {
    writes: [],
    reads: [],
    issues: [],
    visible: [],
    fields,
    rights,
    failAt: 0,
  }
  host.request = async (path, opts = {}) => {
    const reply = (body, status = 200) => ({
      ok: status < 400,
      status,
      body,
      json: async () => body,
    })
    const input = opts.body && JSON.parse(opts.body)
    const url = path.replace('/rest/api/3/', '').split('?')[0]
    if (url === 'issue' || url === 'issueLink') {
      host.writes.push({ url, input })
      if (host.failAt === host.writes.length)
        return reply({ message: 'denied' }, 403)
      if (url === 'issueLink') return reply({}, 201)
      const id = String(host.issues.length + 1)
      const issue = {
        key: 'LAB-' + id,
        id,
        fields: {
          ...input.fields,
          priority: {
            name: input.fields.priority.id === '2' ? 'High' : 'Medium',
          },
        },
      }
      host.issues.push(issue)
      return reply({ key: issue.key, id }, 201)
    }
    host.reads.push(path)
    if (url === 'search/jql') return reply({ issues: host.visible })
    if (url === 'mypermissions')
      return reply({
        permissions: Object.fromEntries(
          host.rights.map((p) => [p, { havePermission: true }]),
        ),
      })
    if (url === 'issueLinkType')
      return reply({ issueLinkTypes: [{ id: '5', name: 'Relates' }] })
    if (url.endsWith('issuetypes'))
      return reply({
        issueTypes: [
          { id: '1', name: 'Task' },
          { id: '2', name: 'Bug' },
        ],
      })
    if (url.includes('issuetypes/'))
      return reply({ fields: host.fields, total: host.fields.length })
    throw Error('Unexpected mock endpoint')
  }
  return host
}
