import { useEffect, useRef, useState } from 'react'
import {
  Check,
  Plus,
  Trash2,
  RefreshCw,
  Database,
  Upload,
  Download,
  Image,
  Table2,
  File,
  ExternalLink,
  Copy,
  Home,
  Globe,
  Send,
  ChevronRight,
  Server,
} from 'lucide-react'
import { useStudio, Modal, Input, Select, Field, IconBtn, Tabs, TableGrid } from './ui.jsx'
import { pictures, newPage, parseRemote, uid, flatten, defaultData } from './model.mjs'
import { api, siteUrl, local, download, validImage, requestData } from './api.js'
import { ThemeFields } from './Inspector.jsx'

function Backend({ close }) {
  const { db, setDb, found, modal, change, doc, page, select, go, toast, open, add } = useStudio()
  const table = modal === 'table' ? found.block : null
  const [tab, choose] = useState(modal === 'inbox' ? 'messages' : 'data')
  const [source, config] = useState(table?.source || { mode: 'database' })
  const [data, set] = useState(table?.data || defaultData),
    [base, saveBase] = useState(db)
  const [rows, inbox] = useState(null),
    [remote, tested] = useState(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [updated, dirty] = useState(false)
  const [settings, policy] = useState(null)
  const file = useRef()
  const setPolicy = (values) => policy({ ...settings, value: { ...settings.value, ...values } })
  async function loadData(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 1900000) throw Error('请选择小于 1.9 MB 的 JSON 文件。')
      const next = parseRemote(JSON.parse(await f.text()))
      saveBase({ ...base, value: next })
      dirty(true)
      fail('')
    } catch (e) {
      fail('无法导入。' + e.message)
    }
  }
  const load = () =>
    api('messages')
      .then(inbox)
      .catch((e) => fail(e.message))
  useEffect(() => {
    if (tab === 'messages') load()
    if (tab === 'settings' && !settings)
      api('settings')
        .then(policy)
        .catch((e) => fail(e.message))
  }, [tab])
  const update = (patch) => {
    config({ ...source, ...patch })
    tested(null)
    fail('')
  }
  async function run(check) {
    wait(true)
    fail('')
    try {
      if (tab === 'settings') {
        await api('settings', 'PUT', settings)
        toast('服务设置已更新')
        close()
        return
      }
      if (check) {
        tested(await requestData(source))
        return
      }
      if (source.mode === 'database' && updated) {
        const out = await api('data', 'PUT', base)
        setDb({ ...base, ...out })
        saveBase({ ...base, ...out })
        dirty(false)
      }
      if (table) {
        if (source.mode === 'remote' && !remote) await requestData(source)
        change(table.id, {
          source: source.mode === 'remote' ? source : { mode: source.mode, url: '', path: '', interval: 0 },
          data,
        })
      }
      toast(table ? '已应用表格配置' : local ? '数据已在当前浏览器更新' : '数据已保存，绑定的表格将自动更新')
      close()
    } catch (e) {
      fail(e.message === 'Failed to fetch' ? '无法读取接口，请检查地址、网络及跨域设置。' : e.message)
    } finally {
      wait(false)
    }
  }
  const refresh = () =>
    api('data')
      .then((d) => {
        setDb(d)
        saveBase(d)
        dirty(false)
        fail('')
      })
      .catch((e) => fail(e.message))
  const bindings = doc.pages.flatMap((p) =>
    flatten(p.blocks)
      .filter((n) => n.type === 'table')
      .map((b) => ({ p, b })),
  )
  const tableOpen = (p, b) => {
    go(p.id)
    select(b.id, true)
    open('table')
  }
  return (
    <Modal
      title={table ? '表格与数据源' : '后端配置'}
      wide
      close={close}
      foot={
        <>
          {error && (
            <span className="inline-error" role="alert">
              {error}
            </span>
          )}
          <button className="btn" onClick={close}>
            {tab === 'data' ? '取消' : '关闭'}
          </button>
          {(tab === 'data' || tab === 'settings') && (
            <button
              className="btn primary"
              disabled={busy || (tab === 'settings' && !settings)}
              onClick={() => run(false)}
            >
              {busy ? '处理中…' : tab === 'settings' ? '保存设置' : table ? '应用更改' : '保存数据'}
            </button>
          )}
        </>
      }
    >
      {!table && (
        <Tabs
          value={tab}
          onChange={(v) => {
            if (updated && v !== 'data') return fail('有未保存的修改，请先保存数据或取消。')
            choose(v)
            fail('')
          }}
          items={[
            ['data', '数据表', Database],
            ['links', '接口绑定', Globe],
            ['messages', '访客留言', Send],
            ...(local ? [] : [['settings', '服务设置', Server]]),
          ]}
        />
      )}
      {tab === 'settings' && settings && (
        <>
          <div className="db-caption">
            <span className="db-icon">
              <Server size={20} />
            </span>
            <div>
              <b>留言服务</b>
              <p>保存后立即生效，已收到的留言仍保留在数据库中。</p>
            </div>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={settings.value.accept}
              onChange={(e) => setPolicy({ accept: e.target.checked })}
            />
            接收访客留言
          </label>
          <Field name="提交成功提示">
            <Input value={settings.value.reply} maxLength={140} onChange={(reply) => setPolicy({ reply })} />
          </Field>
          <Field name="每个来源地址的每分钟提交上限">
            <Input
              type="number"
              min={1}
              max={120}
              value={settings.value.limit || ''}
              onChange={(limit) => setPolicy({ limit: +limit })}
            />
          </Field>
          <p className="note">可设置为 1 到 120 次。如果服务位于反向代理后，同一代理的访客会共享这个上限。</p>
        </>
      )}
      {local && (
        <div className="caution">
          当前仅使用浏览器存储。启动项目中的 Node 服务即可使用共享数据库和访客留言。
        </div>
      )}
      {tab === 'data' && (
        <>
          {table && (
            <Field name="表格数据来源">
              <Select
                label="表格数据来源"
                value={source.mode}
                options={[
                  ['local', '手动编辑 · 随页面发布'],
                  ['database', '内置数据表 · 实时同步'],
                  ['remote', '外部 API · GET 请求'],
                ]}
                onChange={(mode) => update({ mode })}
              />
            </Field>
          )}
          {source.mode === 'database' && (
            <>
              <div className="db-caption">
                <span className="db-icon">
                  <Database size={20} />
                </span>
                <div>
                  <b>{local ? '浏览器数据表' : '内置数据表 · SQLite'}</b>
                  <p>
                    {local ? '仅当前设备可见' : '保存后立即更新访客页中的绑定表格。请只填写可公开的内容。'}
                  </p>
                </div>
                <IconBtn icon={RefreshCw} label="重新读取数据" onClick={refresh} />
              </div>
              {base.rev !== db.rev && <p className="inline-error">服务器已更新，请重新读取数据后编辑。</p>}
              <TableGrid
                data={base.value}
                onChange={(value) => {
                  saveBase({ ...base, value })
                  dirty(true)
                }}
              />
              <div className="db-end">
                <code>GET /api/data</code>
                <input ref={file} type="file" accept=".json,application/json" hidden onChange={loadData} />
                <div className="row">
                  <button className="text-btn" onClick={() => file.current.click()}>
                    <Upload size={15} />
                    导入 JSON
                  </button>
                  <button className="text-btn" onClick={() => download('数据表', base.value)}>
                    <Download size={15} />
                    导出数据
                  </button>
                </div>
              </div>
            </>
          )}
          {source.mode === 'local' && <TableGrid data={data} onChange={set} />}
          {source.mode === 'remote' && (
            <>
              <Field name="接口地址">
                <Input
                  value={source.url}
                  placeholder="https://example.com/api/items"
                  onChange={(url) => update({ url })}
                />
              </Field>
              <div className="two">
                <Field name="数据路径">
                  <Input
                    value={source.path}
                    onChange={(path) => update({ path })}
                    placeholder="如 data.items，根数组留空"
                  />
                </Field>
                <Field name="刷新频率">
                  <Select
                    options={[
                      [0, '打开页面时'],
                      [10, '每 10 秒'],
                      [60, '每分钟'],
                      [300, '每 5 分钟'],
                    ]}
                    value={source.interval || 0}
                    onChange={(v) => update({ interval: +v })}
                  />
                </Field>
              </div>
              <p className="note">
                浏览器直接读取公开的 JSON
                对象数组，字段名将显示为表头。请使用允许跨域读取的接口，地址中不要填写密钥。
              </p>
              <div>
                <button className="btn" disabled={busy} onClick={() => run(true)}>
                  <RefreshCw />
                  测试连接
                </button>
              </div>
              {remote && (
                <div className="result">
                  连接成功 · {remote.rows.length} 行，{remote.cols.length} 列
                  <pre>
                    {JSON.stringify(remote.cols)}
                    <br />
                    {JSON.stringify(remote.rows[0])}
                  </pre>
                </div>
              )}
            </>
          )}
        </>
      )}
      {tab === 'links' && (
        <>
          <p className="note">选择表格配置读取方式。可以绑定上方的共享数据表，也可以连接自己的 JSON 接口。</p>
          {bindings.map(({ p, b }) => (
            <button className="binding" key={p.id + b.id} onClick={() => tableOpen(p, b)}>
              <Table2 />
              <b>
                {p.name} / {b.name}
              </b>
              <span>{{ local: '手动编辑', remote: '外部 API', database: '内置数据表' }[b.source.mode]}</span>
              <ChevronRight />
            </button>
          ))}
          {!bindings.length && (
            <button
              className="btn"
              onClick={() => {
                close()
                add('table')
              }}
            >
              <Plus />
              插入数据表格
            </button>
          )}
          <div className="api-list">
            <b>本机接口</b>
            <p>GET /api/site　已发布页面</p>
            <p>GET /api/data　共享数据表</p>
            <p>POST /api/messages　访客提交留言</p>
          </div>
        </>
      )}
      {tab === 'messages' && (
        <>
          <div className="flex-between">
            <p className="note">展示最近 500 条留言，仅管理端可见。</p>
            <IconBtn label="刷新留言" icon={RefreshCw} onClick={load} />
          </div>
          {rows ? (
            rows.length ? (
              <>
                <div>
                  <button className="btn small" onClick={() => download('访客留言', rows)}>
                    <Download />
                    导出留言
                  </button>
                </div>
                {rows.map((m) => (
                  <article className="message" key={m.id}>
                    <b>{m.name}</b>
                    <span>{m.contact}</span>
                    <time>{new Date(m.created).toLocaleString('zh-CN')}</time>
                    <p>{m.body}</p>
                  </article>
                ))}
              </>
            ) : (
              <div className="no-data">暂无留言</div>
            )
          ) : (
            <div className="no-data">正在加载…</div>
          )}
        </>
      )}
    </Modal>
  )
}
function Pages({ close }) {
  const { doc, page, edit, go, open } = useStudio()
  const [ask, set] = useState('')
  return (
    <Modal
      title="页面管理"
      close={close}
      foot={
        <>
          <button className="btn" onClick={close}>
            完成
          </button>
          <button className="btn primary" onClick={() => open('newPage')}>
            <Plus />
            新建页面
          </button>
        </>
      }
    >
      {doc.pages.map((p, i) => (
        <div key={p.id} className="manage-page">
          <div className="row">
            <IconBtn
              icon={Home}
              label={doc.home === p.id ? '当前主页' : '设为主页'}
              active={doc.home === p.id}
              onClick={() => edit((d) => (d.home = p.id))}
            />
            <Input
              aria-label="页面名"
              value={p.name}
              onChange={(v) => edit((d) => (d.pages[i].name = v), 'rename-page')}
            />
            <IconBtn
              icon={Copy}
              label="复制页面"
              onClick={() =>
                edit((d) => d.pages.push({ ...structuredClone(p), id: uid(), name: p.name + ' 副本' }))
              }
            />
            <IconBtn
              icon={Trash2}
              label="删除页面"
              disabled={doc.pages.length < 2}
              onClick={() => set(p.id)}
            />
            <button
              className="text-btn"
              onClick={() => {
                go(p.id)
                close()
              }}
            >
              {page.id === p.id ? '当前页' : '打开'}
            </button>
          </div>
          {ask === p.id && (
            <div className="row">
              <span>确认移除该页面？</span>
              <button className="btn small" onClick={() => set('')}>
                取消
              </button>
              <button
                className="btn small"
                onClick={() => {
                  edit((d) => {
                    d.pages.splice(i, 1)
                    if (p.id === doc.home) d.home = d.pages[0].id
                  })
                  if (page.id === p.id) go(doc.pages.find((x) => x.id !== p.id).id)
                  set('')
                }}
              >
                确认移除
              </button>
            </div>
          )}
        </div>
      ))}
      <p className="note">点房子图标设置访客打开的主页。可以在导航栏或按钮的交互设置里链接其他页面。</p>
    </Modal>
  )
}
function Publish({ close }) {
  const { flush, doc, toast } = useStudio()
  const [state, set] = useState('ready'),
    [msg, show] = useState('')
  async function publish() {
    set('busy')
    try {
      const rev = await flush()
      await api('publish', 'POST', { rev })
      set('done')
    } catch (e) {
      show(e.message)
      set('ready')
    }
  }
  const done = state === 'done'
  return (
    <Modal
      title={done ? '发布成功' : '发布网站'}
      close={close}
      foot={
        <>
          <button className="btn" onClick={close}>
            {done ? '完成' : '取消'}
          </button>
          {done ? (
            <a className="btn primary" href={siteUrl()} target="_blank" rel="noreferrer">
              打开访客页
              <ExternalLink />
            </a>
          ) : (
            <button className="btn primary" onClick={publish} disabled={state === 'busy'}>
              <Send />
              {state === 'busy' ? '发布中…' : '确认发布'}
            </button>
          )}
        </>
      }
    >
      <div className="publish-info">
        {done ? <Check /> : <Globe />}
        <div>
          <b>{doc.title}</b>
          <p>
            {doc.pages.length} 个页面 · 主页为「{doc.pages.find((p) => p.id === doc.home).name}」
          </p>
        </div>
      </div>
      <p>
        {done
          ? '访客页已更新。后续编辑会保存到草稿，下次发布后再对访客生效。'
          : local
            ? '此模式只会更新当前浏览器中的访客页面。'
            : '发布会将当前草稿同步到本服务的访客页，替换上次发布的版本。'}
      </p>
      <a className="visit-url" href={siteUrl()} target="_blank" rel="noreferrer">
        {siteUrl()}
        <ExternalLink size={15} />
      </a>
      {!local && ['localhost', '127.0.0.1'].includes(location.hostname) && (
        <p className="note">服务当前运行在本机。此操作不会上传到 GitHub 或发布到公网。</p>
      )}
      {msg && <p className="inline-error">{msg}</p>}
    </Modal>
  )
}
export function Dialogs() {
  const { modal, open, doc, page, go, pick, loadImage, edit, replace, imported, toast } = useStudio()
  const [name, set] = useState(modal === 'rename' ? doc.title : ''),
    [kind, choose] = useState('blank'),
    [url, link] = useState(''),
    [bad, fail] = useState('')
  const close = () => open('')
  if (['backend', 'table', 'inbox'].includes(modal)) return <Backend close={close} />
  if (modal === 'pages') return <Pages close={close} />
  if (modal === 'publish') return <Publish close={close} />
  if (modal === 'help')
    return (
      <Modal title="使用帮助" close={close}>
        <ol className="tips">
          <li>单击选中组件，双击文字直接编辑。拖动文字角标可调字号。</li>
          <li>在左侧添加组件，拖动同组图层调整顺序。打开素材可上传图片，选中横幅再替换背景。</li>
          <li>选择数据表格，在右侧修改单元格或配置接口。内置数据表会实时同步到访客页。</li>
          <li>用顶部设备按钮检查布局，进入预览测试链接。点击发布将草稿更新到访客页。</li>
          <li>打开左上方项目菜单可以导入、导出模板。独立数据表和留言需在后端配置中另行导出。</li>
        </ol>
        {[
          ['撤销 / 重做', 'Ctrl + Z / Y'],
          ['复制组件', 'Ctrl + D'],
          ['移动图层', 'Alt + ↑ / ↓'],
          ['删除组件', 'Delete'],
          ['立即保存', 'Ctrl + S'],
          ['退出预览', 'Esc'],
        ].map(([a, b]) => (
          <div key={a} className="flex-between">
            <span>{a}</span>
            <kbd>{b}</kbd>
          </div>
        ))}
      </Modal>
    )
  if (['pick', 'slide', 'galleryPhoto'].includes(modal))
    return (
      <Modal title="选择图片" close={close}>
        <button className="btn" onClick={() => loadImage(modal)}>
          <Upload />
          从电脑上传
        </button>
        <div className="pic-grid">
          {[...doc.assets, ...pictures].map((p) => (
            <button key={p.id} onClick={() => pick(p, modal)}>
              <img src={validImage(p.src) ? p.src : undefined} alt={p.name} />
              {p.name}
            </button>
          ))}
        </div>
        <div className="row">
          <Input placeholder="粘贴图片网址 https://…" value={url} onChange={link} />
          <button
            className="btn primary"
            onClick={() => {
              if (!/^https?:\/\//.test(url)) return fail('请填写 http 或 https 图片地址。')
              const img = new window.Image()
              img.onload = () => pick({ src: url, name: '网络图片' }, modal)
              img.onerror = () => fail('图片加载失败，请检查地址。')
              img.src = url
            }}
          >
            使用
          </button>
        </div>
        {bad && <span className="inline-error">{bad}</span>}
      </Modal>
    )
  if (modal === 'theme')
    return (
      <Modal
        title="全局样式"
        close={close}
        foot={
          <button className="btn primary" onClick={close}>
            完成
          </button>
        }
      >
        <ThemeFields />
      </Modal>
    )
  const perform = () => {
    if (modal === 'import') replace(imported)
    if (modal === 'rename') edit((d) => (d.title = name.trim() || d.title))
    if (modal === 'newPage') {
      const p = newPage(kind)
      p.name = name.trim() || p.name + (doc.pages.length + 1)
      edit((d) => d.pages.push(p))
      go(p.id)
    }
    close()
  }
  return (
    <Modal
      title={{ import: '导入模板', newPage: '新建页面', rename: '重命名项目' }[modal]}
      close={close}
      foot={
        <>
          <button className="btn" onClick={close}>
            取消
          </button>
          <button className="btn primary" onClick={perform}>
            {modal === 'import' ? '导入并替换' : modal === 'rename' ? '确定' : '创建页面'}
          </button>
        </>
      }
    >
      {modal === 'import' ? (
        <p>
          将以「{imported.title}」的 {imported.pages.length}{' '}
          个页面替换当前草稿。已发布版本、数据表与留言保持不变，可用撤销恢复草稿。
        </p>
      ) : (
        <Field name={modal === 'newPage' ? '页面名称' : '项目名称'}>
          <Input
            value={name}
            onChange={set}
            maxLength={48}
            placeholder="输入名称"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) perform()
            }}
          />
        </Field>
      )}
      {modal === 'newPage' && (
        <div className="template-pick">
          {[
            ['blank', '空白页面', File],
            ['portfolio', '摄影作品集', Image],
            ['data', '活动数据表', Table2],
          ].map(([id, title, Icon]) => (
            <button key={id} onClick={() => choose(id)} className={kind === id ? 'selected' : ''}>
              <Icon />
              {title}
            </button>
          ))}
        </div>
      )}
    </Modal>
  )
}
