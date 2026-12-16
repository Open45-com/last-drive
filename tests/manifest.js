import { validate } from '@forge/manifest'
const result = await validate()
if (!result.success) {
  console.error(result.errors)
  process.exitCode = 1
} else console.log('Forge manifest passed local validation.')
