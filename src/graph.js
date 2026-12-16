// Jira returns the visible link IDs. Resolve details through Teamwork Graph as the viewer.
export async function contextFor(request, cloudId, job) {
  const unavailable = {
    message: 'Teamwork Graph context unavailable. Scheduling still works.',
    items: [],
  }
  if (
    !request ||
    !/^[a-zA-Z0-9-]+$/.test(cloudId || '') ||
    !/^\d+$/.test(job.issueId)
  )
    return unavailable
  const ids = [
    ...new Set(
      [job.issueId, ...(job.links || [])].filter((x) => /^\d+$/.test(x)),
    ),
  ].slice(0, 6)
  const fields = ids.map(
    (_, i) =>
      'item' +
      i +
      ': jiraWorkItem(id: $id' +
      i +
      ') { key summary issueType { name } assignee { name } }',
  )
  const query =
    'query LastDrive_Context(' +
    ids.map((_, i) => '$id' + i + ': ID!').join(', ') +
    ') { ' +
    fields.join(' ') +
    ' }'
  const variables = Object.fromEntries(
    ids.map((id, i) => [
      'id' + i,
      'ari:cloud:jira:' + cloudId + ':issue/' + id,
    ]),
  )
  try {
    const result = await request(query, variables)
    if (result.errors?.length || result.data?.item0?.key !== job.id)
      return unavailable
    const items = ids.flatMap((_, i) => {
      const x = result.data['item' + i]
      if (!x?.key || !x.issueType?.name) return []
      return [
        {
          key: x.key,
          type: i ? x.issueType.name : 'Request',
          owner: x.assignee?.name || 'Owner unavailable',
          summary: i ? x.summary : '',
        },
      ]
    })
    return {
      items,
      message: items.length
        ? 'Teamwork Graph · request and up to five visible links'
        : unavailable.message,
    }
  } catch {
    return unavailable
  }
}
