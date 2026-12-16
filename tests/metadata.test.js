import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

test('registered app exposes Last Drive discovery metadata and a read-only MCP tool', () => {
  const manifest = parse(readFileSync('manifest.yml', 'utf8'))
  assert.deepEqual(manifest.app.rovo, {
    tag: 'lastdrv',
    description:
      'Simulate prototype withdrawal and identify tests that lose their only eligible vehicle.',
    keywords: ['prototype', 'schedule', 'vehicle', 'testing'],
  })
  assert.ok(manifest.modules['rovo:mcp'].length)
  assert.equal(
    manifest.modules.action.find((a) => a.key === 'simulate-withdrawal')
      .actionVerb,
    'GET',
  )
})
