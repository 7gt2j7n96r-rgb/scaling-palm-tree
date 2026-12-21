import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { timingSafeEqual } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve, extname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { seed, defaultData, validate, dataValid, flatten } from './src/model.mjs'
const root = dirname(fileURLToPath(import.meta.url))
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain',
}
const error = (code, message) => Object.assign(new Error(message), { code })
async function payload(req, max = 12582912) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') throw error(415, '需要 JSON 数据')
  const chunks = []
  let bytes = 0
  for await (const part of req) {
    bytes += part.length
    if (bytes > max) throw error(413, '内容太大，请压缩图片或精简页面')
    chunks.push(part)
  }
  try {
    return JSON.parse(Buffer.concat(chunks))
  } catch {
    throw error(400, 'JSON 格式错误')
  }
}
function cleanPublic(doc) {
  const live = structuredClone(doc)
  live.assets = []
  for (const page of live.pages) {
    const visible = (blocks) =>
      blocks
        .filter((b) => !b.hidden)
        .map((b) => {
          if (b.children) b.children = visible(b.children)
          if (b.type === 'table' && b.source.mode !== 'local') b.data = { cols: [], rows: [] }
          return b
        })
    page.blocks = visible(page.blocks)
  }
  return live
}
export function createApp({
  folder = process.env.DATA_DIR || join(root, 'data'),
  password = process.env.ADMIN_PASSWORD || '',
} = {}) {
  if (folder !== ':memory:') mkdirSync(folder, { recursive: true })
  const db = new DatabaseSync(folder === ':memory:' ? folder : join(folder, 'pagekit.sqlite'))
  db.exec(
    'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, value TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, contact TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL)',
  )
  const init = seed()
  const settings = { accept: true, reply: '留言已送达，谢谢你的联系。', limit: 20 }
  for (const [id, v] of [
    ['draft', init],
    ['site', cleanPublic(init)],
    ['dataset', defaultData],
    ['settings', settings],
  ])
    db.prepare('INSERT OR IGNORE INTO docs VALUES (?,?,?,?)').run(id, JSON.stringify(v), 1, Date.now())
  const get = (id) => {
    const { value, rev, updated } = db.prepare('SELECT * FROM docs WHERE id=?').get(id)
    return { value: JSON.parse(value), rev, updated }
  }
  // Allow only the port assigned to this workspace when opened via GitHub Codespaces.
  const forwarded =
    process.env.CODESPACES === 'true' && process.env.CODESPACE_NAME
      ? process.env.CODESPACE_NAME +
        '-' +
        (process.env.PORT || 4173) +
        '.' +
        (process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev')
      : null
  const streams = new Set()
  const notify = (kind) => {
    for (const r of streams) r.write('data: ' + kind + '\n\n')
  }
  const save = (id, value, rev) => {
    const updated = Date.now()
    const changed = db
      .prepare('UPDATE docs SET value=?, rev=rev+1, updated=? WHERE id=? AND rev=?')
      .run(JSON.stringify(value), updated, id, rev)
    if (!changed.changes) throw error(409, '其他窗口已修改内容，请先导出当前模板备份，再刷新页面。')
    if (id !== 'draft') notify(id)
    return { rev: rev + 1, updated }
  }
  const limit = new Map()
  const server = createServer(async (req, res) => {
    const { method, headers } = req
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: http: https:; connect-src 'self' http: https:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    const send = (v, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(v))
    }
    try {
      const host = headers.host || ''
      if (!password && host !== forwarded && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host))
        throw error(403, '仅允许本机访问')
      const path = new URL(req.url, 'http://localhost').pathname
      const verb = method + ' ' + path
      if (!['GET', 'HEAD'].includes(method)) {
        const origin = headers.origin ? URL.parse(headers.origin)?.host : undefined
        if (
          headers['sec-fetch-site'] === 'cross-site' ||
          (headers.origin && origin !== host && origin !== forwarded)
        )
          throw error(403, '请使用同源请求')
      }
      const isFile = /^\/(editor\.(js|css)|licenses\.txt|assets\/[a-z0-9_-]+\.(webp|svg))$/.test(path)
      const isPublic =
        isFile ||
        [
          'GET /site',
          'GET /api/site',
          'GET /api/data',
          'GET /api/events',
          'POST /api/messages',
          'GET /api/health',
        ].includes(verb)
      if (!isPublic && password) {
        const actual = Buffer.from(headers.authorization || '')
        const expected = Buffer.from('Basic ' + Buffer.from('admin:' + password).toString('base64'))
        if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
          res.setHeader('WWW-Authenticate', 'Basic realm="PageKit", charset="UTF-8"')
          throw error(401, '请登录 PageKit 管理端')
        }
      }
      if (['GET', 'HEAD'].includes(method) && (isFile || ['/', '/site', '/index.html'].includes(path))) {
        const file = isFile ? path.slice(1) : 'index.html'
        const body = readFileSync(join(root, 'dist', file))
        if (file.startsWith('assets/')) res.setHeader('Cache-Control', 'public,max-age=3600')
        res.writeHead(200, { 'Content-Type': types[extname(file)], 'Content-Length': body.length })
        return res.end(method === 'HEAD' ? undefined : body)
      }
      switch (verb) {
        case 'GET /api/health':
          return send({ ok: true, app: 'PageKit' })
        case 'GET /api/draft':
          return send(get('draft'))
        case 'GET /api/site': {
          const site = get('site')
          site.value.acceptMessages = get('settings').value.accept
          return send(site)
        }
        case 'GET /api/settings':
          return send(get('settings'))
        case 'PUT /api/settings': {
          const { value, rev } = await payload(req, 4000)
          if (
            !Number.isSafeInteger(rev) ||
            typeof value?.accept !== 'boolean' ||
            typeof value.reply !== 'string' ||
            !value.reply.trim() ||
            value.reply.length > 140 ||
            !Number.isInteger(value.limit) ||
            value.limit < 1 ||
            value.limit > 120
          )
            throw error(400, '请检查提示语与提交频率。')
          return send(
            save('settings', { accept: value.accept, reply: value.reply.trim(), limit: value.limit }, rev),
          )
        }
        case 'GET /api/data':
          return send(get('dataset'))
        case 'GET /api/events': {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
          })
          res.write('retry: 3000\n\n')
          streams.add(res)
          const keep = setInterval(() => res.write(': ping\n\n'), 25000)
          res.on('close', () => {
            streams.delete(res)
            clearInterval(keep)
          })
          return
        }
        case 'PUT /api/draft': {
          const { value, rev } = await payload(req)
          if (!Number.isSafeInteger(rev)) throw error(400, '缺少草稿版本号')
          let checked
          try {
            checked = validate(value)
          } catch (e) {
            throw error(400, '页面结构无效，请检查数据。')
          }
          return send(save('draft', checked, rev))
        }
        case 'PUT /api/data': {
          const { value, rev } = await payload(req, 2000000)
          if (!Number.isSafeInteger(rev) || !dataValid(value))
            throw error(400, '表格格式有误，最多 40 列、1000 行。')
          return send(save('dataset', value, rev))
        }
        case 'POST /api/publish': {
          const { rev } = await payload(req, 512)
          const draft = get('draft')
          if (rev !== draft.rev) throw error(409, '请先同步最新草稿。')
          return send(save('site', cleanPublic(draft.value), get('site').rev))
        }
        case 'POST /api/messages': {
          const policy = get('settings').value
          if (!policy.accept) throw error(403, '当前已暂停接收新留言。')
          const ip = req.socket.remoteAddress
          const now = Date.now()
          for (const [k, record] of limit) if (now - record.since > 60000) limit.delete(k)
          const record = limit.get(ip) || { since: now, count: 0 }
          limit.set(ip, record)
          if (++record.count > policy.limit) throw error(429, '发送过于频繁，请稍后再试。')
          const m = await payload(req, 16000)
          if (!get('site').value.pages.some((p) => flatten(p.blocks).some((b) => b.type === 'form')))
            throw error(400, '当前未开放留言。')
          for (const [k, l] of [
            ['name', 80],
            ['contact', 160],
            ['body', 2000],
          ])
            if (typeof m[k] !== 'string' || !m[k].trim() || m[k].length > l)
              throw error(400, '请检查姓名、联系方式与留言内容。')
          db.prepare('INSERT INTO messages(name,contact,body,created) VALUES(?,?,?,?)').run(
            m.name.trim(),
            m.contact.trim(),
            m.body.trim(),
            now,
          )
          return send({ ok: true, message: policy.reply }, 201)
        }
        case 'GET /api/messages':
          return send(db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 500').all())
        default:
          throw error(404, '找不到该内容')
      }
    } catch (e) {
      if (e.code === 'ENOENT') return send({ error: '文件不存在' }, 404)
      if (Number.isInteger(e.code) && e.code >= 400 && e.code < 600) return send({ error: e.message }, e.code)
      console.error(e.message)
      send({ error: '服务异常，请检查存储与请求内容。' }, 500)
    }
  })
  server.on('close', () => db.close())
  return server
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const host = process.env.HOST || '127.0.0.1'
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) && (process.env.ADMIN_PASSWORD || '').length < 16)
    throw Error('外部访问需设置至少 16 位 ADMIN_PASSWORD，并在 HTTPS 网关后使用。')
  const port = Number(process.env.PORT || 4173)
  const app = createApp()
  app.on('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE' ? '端口已被占用，请检查已运行的 PageKit 服务或修改 PORT。' : e.message,
    )
    process.exitCode = 1
  })
  app.listen(port, host, () =>
    console.log('PageKit · 编辑器 http://' + host + ':' + app.address().port + '/  ·  访客页 /site'),
  )
}
