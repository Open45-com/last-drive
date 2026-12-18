// Backend only. Tenant and viewer come from the Forge invocation.
export const query = `query LastDrive_Links($id: ID!) {
  jiraWorkItemHierarchy(id: $id, kinds: [LINKED, BLOCKS, BLOCKED_BY], first: 5) {
    edges { node { ... on JiraWorkItem { id } } }
  }
}`

const codes = new Set([
  'OperationNotSupported',
  'FORBIDDEN',
  'UNAUTHORIZED',
  'UNAUTHENTICATED',
  'ACCESS_DENIED',
  'PERMISSION_DENIED',
  'INSUFFICIENT_SCOPES',
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'GRAPHQL_VALIDATION_FAILED',
  'GRAPHQL_PARSE_FAILED',
  'INTERNAL_SERVER_ERROR',
  'RATE_LIMITED',
  'FieldUndefined',
  'ValidationError',
  'DataFetchingException',
])
const paths = new Set([
  'jiraWorkItemHierarchy',
  'edges',
  'node',
  'id',
  'key',
  'summary',
  'issueType',
  'name',
  'assignee',
  'pageInfo',
  'hasNextPage',
])
export async function readLinks(
  { context, payload },
  request,
  hydrate,
  log = (entry) => console.info('last-drive.graph', entry),
  checkLinked,
) {
  let status = 0
  const fail = (reason, error) => {
    const code =
      error?.extensions?.code ??
      error?.extensions?.classification ??
      error?.errorType
    const path = Array.isArray(error?.path)
      ? error.path
          .slice(0, 10)
          .map((k) => (paths.has(k) ? k : typeof k === 'number' ? '[]' : '?'))
          .join('.')
      : ''
    log({
      status,
      reason,
      code: codes.has(code) ? code : code ? 'OTHER' : '',
      path,
    })
    return { source: 'unavailable', items: [] }
  }
  const tenant =
    /^ari:cloud:jira::site\/([a-zA-Z0-9-]+)$/.exec(
      context?.installContext || '',
    )?.[1] || context?.cloudId
  if (!context?.accountId) return fail('missing_viewer')
  if (!/^[a-zA-Z0-9-]{1,64}$/.test(tenant || '')) return fail('missing_tenant')
  if (!/^\d{1,20}$/.test(payload?.issueId || '')) return fail('invalid_issue')
  try {
    const response = await request(query, {
      id: 'ari:cloud:jira:' + tenant + ':issue/' + payload.issueId,
    })
    status = Number.isInteger(response.status) ? response.status : 0
    let body
    try {
      body = await response.json()
    } catch {
      return fail(response.ok ? 'invalid_json' : 'http_error')
    }
    if (!response.ok) return fail('http_error', body?.errors?.[0])
    if (body?.errors?.length) {
      const failed = fail('graphql_error', body.errors[0])
      if (
        checkLinked &&
        body.errors[0]?.extensions?.classification === 'OperationNotSupported'
      ) {
        const verified = await checkLinked(tenant, payload.issueId, request)
        if (verified.length) return { ...failed, verifiedTitles: verified }
      }
      return failed
    }
    const connection = body?.data?.jiraWorkItemHierarchy
    if (!Array.isArray(connection?.edges)) return fail('missing_connection')
    const prefix = 'ari:cloud:jira:' + tenant + ':issue/'
    const ids = [
      ...new Set(
        connection.edges.slice(0, 5).flatMap((edge) => {
          const raw = edge?.node?.id
          if (typeof raw !== 'string') return []
          const id = raw.startsWith(prefix) ? raw.slice(prefix.length) : raw
          return /^\d{1,20}$/.test(id) && id !== String(payload.issueId)
            ? [id]
            : []
        }),
      ),
    ]
    if (connection.edges.length && !ids.length) return fail('invalid_link_ids')
    let items = []
    if (ids.length) {
      status = 0
      try {
        const lookup = await hydrate(ids)
        status = Number.isInteger(lookup.status) ? lookup.status : 0
        if (!lookup.ok) return fail('jira_http_error')
        const data = await lookup.json()
        if (!Array.isArray(data?.issues)) return fail('jira_invalid_response')
        items = ids.flatMap((id) => {
          const issue = data.issues.find((x) => String(x?.id) === id)
          if (!issue?.key || !issue.fields) return []
          const f = issue.fields
          return [
            {
              key: issue.key,
              type: f.issuetype?.name || 'Linked issue',
              summary: f.summary || '',
              owner: f.assignee?.displayName || 'Owner unavailable',
            },
          ]
        })
        if (!items.length) return fail('jira_no_visible_items')
      } catch {
        return fail('jira_transport_error')
      }
    }
    log({ status, reason: 'success', count: items.length })
    return {
      source: 'graph',
      items,
      more: connection.edges.length >= 5,
      partial: items.length < ids.length,
    }
  } catch {
    return fail('transport_error')
  }
}
