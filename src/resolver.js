import api, { route } from '@forge/api'
import ResolverModule from '@forge/resolver'
import { readLinks } from './graph.js'
import { checkTitles } from './checkTitles.js'

async function checkLinked(tenant, issueId, request) {
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueId}?fields=issuelinks`)
  if (!res.ok) return []
  const links = (await res.json()).fields.issuelinks.slice(0, 5).map((link) => {
    const issue = link.inwardIssue || link.outwardIssue
    return { id: issue?.id, key: issue?.key, title: issue?.fields?.summary }
  })
  const keys = await checkTitles(tenant, links, request)
  return links.filter((item) => keys.has(item.key))
}

const Resolver = ResolverModule.default ?? ResolverModule
const resolver = new Resolver()
resolver.define('linked-defects', (event) =>
  readLinks(
    event,
    (query, variables) => api.asUser().requestTeamworkGraph(query, variables),
    (ids) =>
      api.asUser().requestJira(route`/rest/api/3/issue/bulkfetch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          issueIdsOrKeys: ids,
          fields: ['summary', 'issuetype', 'assignee'],
        }),
      }),
    undefined,
    checkLinked,
  ),
)
export const handler = resolver.getDefinitions()
