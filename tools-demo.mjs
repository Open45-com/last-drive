// Produce local data only for a coordinator's approved sandbox import.
import { requests } from './src/sample.js'
import { jiraFields } from './src/practice.js'
console.log(JSON.stringify(requests.map(jiraFields), null, 2))
