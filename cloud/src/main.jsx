import { Access } from './Login.jsx'
import './login.css'
import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react'
import { Expand, Shrink, AlertCircle } from 'lucide-react'
import { api, local, publicView, readPhoto, download } from './api.js'
import { make, locate, cloneTree, validate, uid, labels } from './model.mjs'
import { Studio, IconBtn } from './ui.jsx'
import { Inspector } from './Inspector.jsx'
import { Site } from './Site.jsx'
import { Toolbar, Left, StatusBar, devices } from './Panels.jsx'
import { Dialogs } from './Dialogs.jsx'
import './editor.css'

function useNotice() {
  const [msg, set] = useState('')
  const timer = useRef()
  const notify = useCallback((text) => {
    set(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => set(''), 3500)
  }, [])
  return [
    notify,
    msg && (
      <div className="notice" role="status">
        {msg}
      </div>
    ),
  ]
}
function App() {
  const [snapshot, set] = useState(),
    [db, setDb] = useState(),
    [error, fail] = useState('')
  useEffect(() => {
    let active = true
    let version = '',
      pending = false
    async function update() {
      if (!active || pending || (version && document.hidden)) return
      pending = true
      try {
        if (!publicView) {
          const [draft, table] = await Promise.all([api('draft'), api('table')])
          if (active) {
            setDb(table)
            set(draft)
          }
          return
        }
        if (version && version === (await api('revision')).version) return
        const fresh = await api('site')
        if (active) {
          version = fresh.version
          setDb(fresh.data)
          set(fresh)
          fail('')
        }
      } catch (err) {
        if (active && !version) fail(err.message)
      } finally {
        pending = false
      }
    }
    update()
    if (!publicView)
      return () => {
        active = false
      }
    const timer = setInterval(update, 20000)
    window.addEventListener('pageshow', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('pageshow', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  if (error)
    return (
      <div className="load-error">
        <AlertCircle />
        <h2>{publicView ? '页面加载失败' : '工作区加载失败'}</h2>
        <p>{error}</p>
        <button className="btn primary" onClick={() => location.reload()}>
          重新加载
        </button>
      </div>
    )
  if (!snapshot || !db) return <div className="load-error">正在读取页面…</div>
  return publicView ? (
    <Visitor doc={snapshot.value} db={db} />
  ) : (
    <Editor initial={snapshot} db={db} setDb={setDb} />
  )
}
function Visitor({ doc, db }) {
  const [pid, go] = useState(() => new URLSearchParams(location.search).get('page'))
  const [toast, notice] = useNotice()
  const page = doc.pages.find((p) => p.id === pid) || doc.pages.find((p) => p.id === doc.home)
  useEffect(() => {
    document.title = page.name + ' · ' + doc.title
  }, [doc, page])
  useEffect(() => {
    const pop = () => go(new URLSearchParams(location.search).get('page'))
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [doc.home])
  const navigate = (id) => {
    if (!doc.pages.some((p) => p.id === id)) return toast('目标页面不存在。')
    const u = new URL(location.href)
    u.searchParams.set('page', id)
    history.pushState(null, '', u)
    go(id)
    window.scrollTo(0, 0)
  }
  return (
    <div className="visitor" style={{ background: doc.theme.bg }}>
      <Site key={page.id} doc={doc} page={page} db={db} go={navigate} toast={toast} />
      {notice}
    </div>
  )
}
const firstFocus = (p) => p.blocks.find((b) => b.type === 'hero')?.children[0]?.id || p.blocks[0]?.id || ''
function Editor({ initial, db, setDb }) {
  const [doc, setDoc] = useState(initial.value)
  const latest = useRef(doc),
    rev = useRef(initial.rev),
    saved = useRef(doc),
    job = useRef(null),
    lastError = useRef(null)
  const [status, setStatus] = useState('saved'),
    [toast, notice] = useNotice()
  const [pid, setPid] = useState(doc.home),
    page = doc.pages.find((p) => p.id === pid) || doc.pages.find((p) => p.id === doc.home)
  const [selected, choose] = useState(() => firstFocus(page)),
    found = locate(page.blocks, selected)
  const [folded, setFolded] = useState(() => page.blocks.filter((n) => n.type === 'box').map((b) => b.id))
  const [leftTab, setLeftTab] = useState('layers'),
    [menu, setMenu] = useState(''),
    [drawer, setDrawer] = useState('')
  const [modal, open] = useState(''),
    [preview, setPreview] = useState(false),
    [focus, setFocus] = useState(false)
  const [device, setDevice] = useState(() => (window.innerWidth < 620 ? 'phone' : 'desktop')),
    [zoom, setZoom] = useState(0),
    [area, setArea] = useState(0)
  const [imported, setImport] = useState(null),
    importRef = useRef(),
    photoRef = useRef(),
    photoMode = useRef()
  const history = useRef({ prev: [], next: [], time: 0, key: '' }).current
  const frame = useRef(null),
    sheet = useRef(null),
    work = useRef(null)
  const [dropTarget, mark] = useState('')
  const [, DevIcon, deviceTitle, designWidth] = devices.find((d) => d[0] === device)
  const screen = device === 'desktop' && area > 0 && area < 640 ? 960 : designWidth
  const width = preview && device === 'desktop' ? area || screen : screen
  const scale = preview
    ? Math.min(1, (area || width) / width)
    : zoom || Math.min(1, (area || screen) / screen)
  useLayoutEffect(() => {
    const observer = new ResizeObserver((entries) => setArea(Math.floor(entries[0].contentRect.width)))
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    document.title = doc.title + ' · PageKit'
  }, [doc.title])
  function flush() {
    if (job.current) return job.current
    job.current = (async () => {
      while (latest.current !== saved.current) {
        const v = latest.current
        setStatus('saving')
        const out = await api('draft', 'PUT', { value: v, rev: rev.current })
        saved.current = v
        rev.current = out.rev
      }
      lastError.current = null
      setStatus('saved')
      return rev.current
    })()
      .catch((e) => {
        lastError.current = e
        setStatus('error')
        throw e
      })
      .finally(() => {
        job.current = null
      })
    return job.current
  }
  function retry() {
    flush()
      .then(() => toast(local ? '已保存到此浏览器' : '草稿已保存'))
      .catch((e) => toast(e.message))
  }
  useEffect(() => {
    if (doc === saved.current) return
    const t = setTimeout(() => flush().catch((e) => toast(e.message)), 440)
    return () => clearTimeout(t)
  }, [doc])
  useEffect(() => {
    const before = (e) => {
      if (latest.current !== saved.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    const hide = () => {
      if (document.hidden) flush().catch(() => {})
    }
    window.addEventListener('beforeunload', before)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('beforeunload', before)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  function commit(next) {
    latest.current = next
    setDoc(next)
    setStatus(next === saved.current ? 'saved' : 'saving')
  }
  function edit(fn, key = '') {
    // Keep draft history separate from live records and submitted messages.
    const current = latest.current,
      next = structuredClone(current)
    const p = next.pages.find((x) => x.id === page.id)
    fn(next, p)
    const now = Date.now()
    if (!key || history.key !== key || now - history.time > 650) {
      history.prev.push(current)
      if (history.prev.length > 60) history.prev.shift()
    }
    history.time = now
    history.key = key
    history.next = []
    commit(next)
  }
  function travel(from, to) {
    if (!history[from].length) return
    const d = history[from].pop()
    history[to].push(latest.current)
    history.key = ''
    commit(d)
    const p = d.pages.find((x) => x.id === page.id) || d.pages.find((x) => x.id === d.home)
    setPid(p.id)
    if (!locate(p.blocks, selected)) choose(firstFocus(p))
  }
  const undo = () => travel('prev', 'next'),
    redo = () => travel('next', 'prev')
  const change = (id, patch, key) =>
    edit((d, p) => Object.assign(locate(p.blocks, id).block, patch), key ? id + key : '')
  function select(id, scroll = false) {
    choose(id)
    const info = locate(page.blocks, id)
    if (info?.parent) setFolded((f) => f.filter((k) => k !== info.parent.id))
    if (scroll) {
      setDrawer('')
      requestAnimationFrame(() =>
        sheet.current
          ?.querySelector('[data-node="' + id + '"]')
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      )
    }
  }
  function go(id) {
    const p = latest.current.pages.find((x) => x.id === id)
    if (!p) return toast('没有找到该页面。')
    setPid(id)
    choose(firstFocus(p))
    setDrawer('')
    setLeftTab('layers')
    setFolded([])
    frame.current.scrollTo(0, 0)
  }
  function add(t, parent = null, props = {}, target = null) {
    const b = make(t, props)
    if (!parent && t === 'text') Object.assign(b, { size: 28 })
    if (!parent && t === 'button') Object.assign(b, { bg: '#191C22', color: '#FFFFFF' })
    edit((d, p) => {
      if (parent) locate(p.blocks, parent).block.children.push(b)
      else {
        const index = p.blocks.findIndex((n) => n.id === (target || found?.parent?.id || selected))
        if (index < 0) p.blocks.push(b)
        else p.blocks.splice(index + (target ? 0 : 1), 0, b)
      }
    })
    if (parent) setFolded((f) => f.filter((k) => k !== parent))
    setLeftTab('layers')
    select(b.id, true)
  }
  function remove() {
    if (!found) return
    const next = found.items[found.index + 1] || found.items[found.index - 1] || found.parent
    edit((d, p) => {
      const n = locate(p.blocks, selected)
      n.items.splice(n.index, 1)
    })
    choose(next?.id || '')
    toast('已删除，可撤销')
  }
  function duplicate() {
    if (!found) return
    const copy = cloneTree(found.block)
    copy.name += ' 副本'
    edit((d, p) => {
      const n = locate(p.blocks, selected)
      n.items.splice(n.index + 1, 0, copy)
    })
    select(copy.id, true)
  }
  function move(offset) {
    if (!found || !found.items[found.index + offset]) return
    edit((d, p) => {
      const n = locate(p.blocks, selected)
      n.items.splice(n.index + offset, 0, ...n.items.splice(n.index, 1))
    })
    select(selected, true)
  }
  function drop(e, id) {
    e.preventDefault()
    mark('')
    const t = e.dataTransfer.getData('pagekit/new'),
      from = e.dataTransfer.getData('pagekit/id')
    const dest = locate(page.blocks, id)
    if (t && Object.hasOwn(labels, t)) return add(t, null, {}, dest?.parent?.id || id || 'end')
    const src = locate(page.blocks, from)
    if (!src || from === id) return
    if (src.parent?.id !== dest?.parent?.id) return toast('请在同一组中调整图层顺序。')
    edit((d, p) => {
      const n = locate(p.blocks, from)
      const [item] = n.items.splice(n.index, 1)
      const at = n.items.findIndex((v) => v.id === id)
      n.items.splice(at < 0 ? n.items.length : at, 0, item)
    })
    select(from, true)
  }
  function pick(item, mode = 'pick') {
    const b = found?.block
    if (mode === 'slide') change(selected, { slides: [...b.slides, item.src] })
    else if (mode === 'galleryPhoto')
      add('image', selected, { name: item.name, alt: item.name, src: item.src, height: 248 })
    else if (b && ['hero', 'image'].includes(b.type))
      change(selected, { src: item.src, ...(b.type === 'image' ? { alt: item.name } : {}) })
    else add('image', null, { src: item.src, alt: item.name, name: item.name })
    open('')
    setDrawer('')
  }
  function loadImage(mode) {
    photoMode.current = mode
    photoRef.current.click()
  }
  async function upload(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const item = { id: uid(), name: file.name.replace(/\.\w+$/, ''), src: await readPhoto(file) }
      if (JSON.stringify(doc).length + item.src.length * 2 > 11000000) throw Error('图片过大，请压缩后重试。')
      edit((d) => d.assets.unshift(item))
      if (photoMode.current !== 'library') pick(item, photoMode.current)
      else toast('图片已添加到素材库')
    } catch (err) {
      toast(err.message)
    }
  }
  async function importFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 12000000) throw Error('模板超过 12 MB')
      setImport(validate(JSON.parse(await f.text())))
      open('import')
    } catch (err) {
      toast(err instanceof SyntaxError ? '请选择有效的 JSON 模板。' : err.message)
    }
  }
  function togglePreview() {
    setPreview((v) => !v)
    setMenu('')
    setDrawer('')
    frame.current.scrollTo(0, 0)
  }
  function chooseDevice(id) {
    setDevice(id)
    setZoom(0)
    frame.current.scrollTo(0, 0)
  }
  function openLeft() {
    setLeftTab('add')
    if (window.innerWidth < 890) setDrawer('left')
    setFocus(false)
  }
  useEffect(() => {
    const keydown = (e) => {
      if (modal || e.isComposing) return
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault()
        retry()
        return
      }
      if (e.target.closest('input,textarea,select,[contenteditable]')) return
      if (e.key === 'Escape') {
        if (preview) togglePreview()
        else if (focus) setFocus(false)
        else if (drawer) setDrawer('')
        else if (menu) setMenu('')
        else choose('')
      }
      if (preview) return
      if (mod && ['z', 'y', 'd'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        if (e.key.toLowerCase() === 'd') duplicate()
        else if (e.key.toLowerCase() === 'y' || e.shiftKey) redo()
        else undo()
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        remove()
      }
      if (e.altKey && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        move(e.key === 'ArrowUp' ? -1 : 1)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  const ctx = {
    doc,
    page,
    selected,
    found,
    edit,
    change,
    select,
    add,
    remove,
    duplicate,
    move,
    drop,
    go,
    history,
    undo,
    redo,
    status,
    flush,
    retry,
    menu,
    setMenu,
    drawer,
    setDrawer,
    open,
    modal,
    preview,
    togglePreview,
    device,
    chooseDevice,
    zoom,
    setZoom,
    scale,
    db,
    setDb,
    folded,
    setFolded,
    leftTab,
    setLeftTab,
    loadImage,
    pick,
    toast,
    importRef,
    imported,
    replace: (d) => {
      edit((n) => Object.assign(n, d))
      go(d.home)
    },
  }
  return (
    <Studio.Provider value={ctx}>
      <div
        className={'editor' + (preview ? ' preview' : '') + (focus ? ' focus' : '')}
        onClick={() => menu && setMenu('')}
        onPointerDown={(e) => {
          if (menu && !e.target.closest('.pop')) setMenu('')
        }}
      >
        <Toolbar />
        <div className="work" ref={work}>
          {drawer && <button className="scrim" aria-label="关闭侧栏" onClick={() => setDrawer('')} />}
          <aside className={'panel left ' + (drawer === 'left' ? 'drawer' : '')}>
            <Left />
          </aside>
          <main className="work-area">
            <div
              className="canvas"
              ref={frame}
              onClick={(e) => {
                if (!preview && !e.target.closest('button,.unit')) choose('')
              }}
              onDragOver={(e) => {
                e.preventDefault()
                mark(e.target.closest('.site>.unit')?.dataset.node || 'end')
              }}
              onDragLeave={(e) => {
                if (!frame.current.contains(e.relatedTarget)) mark('')
              }}
              onDrop={(e) => drop(e, dropTarget)}
            >
              <div className="canvas-sheet" ref={sheet} style={{ width: width * scale }}>
                {!preview && (
                  <div className="sheet-info">
                    <DevIcon size={15} />
                    {deviceTitle}
                    <span>{screen} px</span>
                    <IconBtn
                      label={focus ? '显示侧栏' : '专注画布'}
                      icon={focus ? Shrink : Expand}
                      size={15}
                      onClick={() => setFocus(!focus)}
                    />
                  </div>
                )}
                <div className="paper" style={{ zoom: scale, width }}>
                  {dropTarget && /^[\w-]+$/.test(dropTarget) && (
                    <style>
                      {'.site > [data-node="' + dropTarget + '"]{box-shadow:0 -5px #6944ff!important}'}
                    </style>
                  )}
                  <Site
                    key={page.id + preview}
                    page={page}
                    doc={doc}
                    db={db}
                    selected={selected}
                    select={select}
                    edit={!preview}
                    preview={preview}
                    change={change}
                    scale={scale}
                    go={go}
                    toast={toast}
                    add={openLeft}
                  />
                </div>
              </div>
            </div>
            {!preview && <StatusBar />}
          </main>
          <aside className={'panel right ' + (drawer === 'right' ? 'drawer' : '')}>
            <Inspector key={selected || 'global'} />
          </aside>
        </div>
        {modal && <Dialogs key={modal} />}
        <input
          hidden
          ref={photoRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
          onChange={upload}
        />
        <input hidden ref={importRef} type="file" accept=".json,application/json" onChange={importFile} />
        {notice}
      </div>
    </Studio.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <Access>
    <App />
  </Access>,
)
