import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createApp } from '../server.mjs'
import { parseRemote, seed, validate, newPage, cloneTree, flatten } from '../src/model.mjs'

async function fixture(t, options = {}) {
  const app = createApp({ folder: ':memory:', password: '', ...options })
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const url = 'http://127.0.0.1:' + app.address().port
  const close = async () => {
    if (app.listening) {
      const done = once(app, 'close')
      app.close()
      app.closeAllConnections()
      await done
    }
  }
  t.after(close)
  const raw = (path, method = 'GET', body, headers = {}) =>
    fetch(url + path, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
  const api = async (path, method, body, code = 200, headers) => {
    const r = await raw('/api/' + path, method, body, headers)
    assert.equal(r.status, code)
    return r.json()
  }
  return { api, close, raw }
}
test('editor and public page both load with bundled CSS, JavaScript and gallery files', async (t) => {
  const { raw } = await fixture(t)
  for (const file of [
    '/',
    '/site',
    '/editor.css',
    '/editor.js',
    '/assets/logo.svg',
    '/assets/forest.webp',
    '/assets/sea.webp',
    '/assets/sand.webp',
    '/assets/alpine.webp',
  ]) {
    const resp = await raw(file)
    assert.equal(resp.status, 200)
    assert((await resp.arrayBuffer()).byteLength > 80)
  }
  assert.equal((await raw('/data/pagekit.sqlite')).status, 404)
  assert.equal((await raw('/server.mjs')).status, 404)
})
test('draft save, stale write conflict, explicit publish, hidden content exclusion', async (t) => {
  const { api } = await fixture(t)
  const draft = await api('draft')
  const before = (await api('site')).value.title
  draft.value.title = '工作室 2'
  draft.value.assets.push({ id: 'demo', src: './assets/forest.webp', name: 'private asset' })
  draft.value.pages[0].blocks[1].children[0].hidden = true
  const result = await api('draft', 'PUT', draft)
  assert.equal(result.rev, 2)
  assert.equal((await api('site')).value.title, before)
  assert.equal((await api('draft')).value.title, '工作室 2')
  await api('draft', 'PUT', draft, 409)
  await api('publish', 'POST', { rev: 1 }, 409)
  await api('publish', 'POST', { rev: 2 })
  const live = await api('site')
  assert.equal(live.value.title, '工作室 2')
  assert.equal(live.value.assets.length, 0)
  assert(!JSON.stringify(live).includes('山野之间'))
  assert(JSON.stringify(await api('draft')).includes('山野之间'))
})
test('dynamic table persists, rejects invalid cells and notifies subscribed viewers', async (t) => {
  const { raw, api } = await fixture(t)
  const before = await api('data')
  const stream = await raw('/api/events')
  const reader = stream.body.getReader()
  await reader.read()
  before.value.rows[0][0] = '新地点'
  await api('data', 'PUT', before)
  const incoming = await reader.read()
  assert.match(new TextDecoder().decode(incoming.value), /data: dataset/)
  await reader.cancel()
  assert.equal((await api('data')).value.rows[0][0], '新地点')
  await api('data', 'PUT', before, 409)
  await api('data', 'PUT', { rev: 2, value: { cols: ['a'], rows: [['a', 'b']] } }, 400)
})
test('admin access, cross-origin write protection, inbox and public submission', async (t) => {
  const password = 'test-only-' + Date.now()
  const { api, raw } = await fixture(t, { password })
  const auth = { authorization: 'Basic ' + Buffer.from('admin:' + password).toString('base64') }
  await api('draft', 'GET', undefined, 401)
  await api('draft', 'GET', undefined, 200, auth)
  await api('site')
  assert.equal((await raw('/site')).status, 200)
  assert.equal((await raw('/')).status, 401)
  await api('data', 'PUT', { rev: 1 }, 401)
  const msg = { name: '测试用户', contact: 'demo@example.org', body: '这是一条测试留言' }
  await api('messages', 'POST', { ...msg, name: '' }, 400)
  await api('messages', 'POST', msg, 403, { origin: 'https://example.org' })
  await api('messages', 'POST', msg, 201)
  await api('messages', 'GET', undefined, 401)
  const messages = await api('messages', 'GET', undefined, 200, auth)
  assert.equal(messages.length, 1)
  assert.equal(messages[0].body, msg.body)
  assert(!JSON.stringify(await api('site')).includes(msg.contact))
})
test('database survives restarting the HTTP server', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'pagekit-test-'))
  try {
    const instance = await fixture(t, { folder })
    const draft = await instance.api('draft')
    draft.value.title = '重启后保留'
    await instance.api('draft', 'PUT', draft)
    await instance.close()
    const restarted = await fixture(t, { folder })
    assert.equal((await restarted.api('draft')).value.title, '重启后保留')
    await restarted.close()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
test('message settings change without republishing', async (t) => {
  const { api } = await fixture(t)
  const settings = await api('settings')
  const msg = { name: '测试', contact: 'demo@example.org', body: '设置测试' }
  settings.value.accept = false
  const out = await api('settings', 'PUT', settings)
  assert.equal((await api('site')).value.acceptMessages, false)
  await api('messages', 'POST', msg, 403)
  settings.value.accept = true
  settings.rev = out.rev
  settings.value.reply = '收到！'
  settings.value.limit = 1
  await api('settings', 'PUT', settings)
  assert.equal((await api('messages', 'POST', msg, 201)).message, '收到！')
  await api('messages', 'POST', msg, 429)
})
test('portable templates and remote JSON mapping', () => {
  const doc = seed()
  doc.pages.push(newPage('data'), newPage('blank'))
  const hero = doc.pages[0].blocks[1]
  const copy = cloneTree(hero)
  assert(!flatten([copy]).some((b) => flatten([hero]).some((a) => a.id === b.id)))
  assert.deepEqual(validate(doc), doc)
  assert.deepEqual(parseRemote({ items: [{ name: '青山', visitors: 30 }, { name: '日落' }] }, 'items'), {
    cols: ['name', 'visitors'],
    rows: [
      ['青山', '30'],
      ['日落', ''],
    ],
  })
  assert.throws(() => parseRemote({ data: [] }, 'missing'))
  doc.pages[0].blocks[0].type = 'bogus'
  assert.throws(() => validate(doc))
})
