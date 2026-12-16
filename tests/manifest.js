import { validate } from '@forge/manifest'
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import './metadata.test.js'
let result = await validate()
if (
  !result.success &&
  result.errors.length === 1 &&
  result.errors[0].message === "app should NOT have additional property 'rovo'"
) {
  // Local 13.11.0 predates discovery metadata. Keep the deployed file intact.
  const file = '.manifest-check-' + randomUUID() + '.yml'
  const source = readFileSync('manifest.yml', 'utf8')
  writeFileSync(file, source.replace(/^  rovo:\r?\n(?:    [^\n]*\n)+/m, ''), {
    flag: 'wx',
  })
  try {
    result = await validate(false, file)
  } finally {
    unlinkSync(file)
  }
  console.log(
    'Pinned schema checked all fields except app.rovo, covered by the metadata test. Central Forge lint is required.',
  )
}
if (!result.success) {
  console.error(result.errors)
  process.exitCode = 1
} else console.log('Local manifest checks complete.')
