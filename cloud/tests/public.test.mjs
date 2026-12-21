import test from 'node:test'
import assert from 'node:assert/strict'
import { seed, defaultData, validate } from '../src/model.mjs'
import { snapshot } from '../src/snapshot.mjs'
import { endpoint, publicKey } from '../src/config.mjs'
test('Visible content excludes draft-only assets and hidden components', () => {
  const d = seed()
  d.assets = [{ name: 'private', src: 'private-source' }]
  d.pages[0].blocks.push({ type: 'text', id: 'hidden', name: 'test', text: 'unpublished', hidden: true })
  const publicContent = snapshot(validate(d), defaultData)
  assert.deepEqual(publicContent.page.assets, [])
  assert.ok(!JSON.stringify(publicContent).includes('unpublished'))
  assert.deepEqual(publicContent.table, defaultData)
  d.pages[0].blocks = d.pages[0].blocks.filter((b) => b.type !== 'table')
  assert.deepEqual(snapshot(d, defaultData).table.rows, [])
})
test('Only a publishable client identifier is configured', () => {
  assert.match(publicKey, /^sb_publishable_/)
  assert.match(endpoint, /^https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\/rpc\/pagekit_rpc$/)
})
test(
  'Anonymous readers only see the published site',
  { skip: process.env.PAGEKIT_LIVE_CHECK !== '1' },
  async () => {
    const check = async (op) => {
      const result = await fetch(endpoint, {
        method: 'POST',
        headers: { apikey: publicKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ op }),
        signal: AbortSignal.timeout(20000),
      })
      assert.equal(result.status, 200)
      return result.json()
    }
    const page = await check('site')
    assert.ok(page.value.pages.length >= 1)
    assert.equal((await check('revision')).version, page.version)
    for (const op of ['draft', 'table', 'messages', 'settings']) assert.equal((await check(op)).code, 401)
  },
)
