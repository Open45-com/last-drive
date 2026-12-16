import api from '@forge/api'
import ResolverModule from '@forge/resolver'
import { readLinks } from './graph.js'

const Resolver = ResolverModule.default ?? ResolverModule
const resolver = new Resolver()
resolver.define('linked-defects', (event) =>
  readLinks(event, (query, variables) =>
    api.asUser().requestTeamworkGraph(query, variables),
  ),
)
export const handler = resolver.getDefinitions()
