// Produce local data only for a coordinator's approved sandbox import.
import { requests } from './src/sample.js'
const rows = requests.map((j) => ({
  summary: j.title,
  priority: ['', 'High', 'Medium', 'Low'][j.priority],
  labels: [
    'last-drive',
    [
      'ld',
      j.duration,
      j.region,
      j.software.replace('.', ''),
      j.hardware,
      j.start,
      j.end,
    ]
      .map((x) => (x === '*' ? 'any' : String(x).toLowerCase()))
      .join('-'),
  ],
}))
console.log(JSON.stringify(rows, null, 2))
