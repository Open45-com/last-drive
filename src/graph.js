// Backend only. Tenant and viewer come from the Forge invocation.
export const query = `query LastDrive_Links($id: ID!) {
  jiraWorkItemHierarchy(id: $id, kinds: [LINKED, BLOCKS, BLOCKED_BY], first: 5) {
    edges { node { ... on JiraWorkItem { id key summary issueType { name } assignee { name } } } }
    pageInfo { hasNextPage }
  }
}`

const codes = new Set([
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
  log = (entry) => console.info('last-drive.graph', entry),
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
    if (body?.errors?.length) return fail('graphql_error', body.errors[0])
    const connection = body?.data?.jiraWorkItemHierarchy
    if (!Array.isArray(connection?.edges)) return fail('missing_connection')
    const items = connection.edges.slice(0, 5).flatMap((edge) => {
      const x = edge?.node
      if (typeof x?.key !== 'string' || !x.key) return []
      return [
        {
          key: x.key,
          type: x.issueType?.name || 'Linked issue',
          summary: x.summary || '',
          owner: x.assignee?.name || 'Owner unavailable',
        },
      ]
    })
    log({ status, reason: 'success', count: items.length })
    return {
      source: 'graph',
      items,
      more: connection.pageInfo?.hasNextPage === true,
    }
  } catch {
    return fail('transport_error')
  }
}
