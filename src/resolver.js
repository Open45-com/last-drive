import api, { route } from '@forge/api'
import ResolverModule from '@forge/resolver'
import { readLinks } from './graph.js'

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
  ),
)
export const handler = resolver.getDefinitions()
