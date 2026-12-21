import { createContext, useContext, useEffect, useState, useRef } from 'react'
import { ChevronLeft, ChevronRight, X, Menu, Type, Image as Photo, RefreshCw, Layers } from 'lucide-react'
import { api, requestData, validImage, fontValue } from './api.js'
import { fonts } from './model.mjs'
import './site.css'

const View = createContext(null)
export function Site({ doc, page, edit, db, select, selected, change, scale = 1, go, toast, add, preview }) {
  const [light, setLight] = useState(null)
  const root = useRef()
  const follow = (href) => {
    if (!href) return
    if (href.startsWith('page:')) return go(href.slice(5))
    if (href === '#top') return root.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (href.startsWith('#')) {
      const dest = [...root.current.querySelectorAll('[data-node]')].find(
        (e) => e.dataset.node === href.slice(1),
      )
      if (dest) dest.scrollIntoView({ behavior: 'smooth', block: 'start' })
      else toast('目标区块不存在或已隐藏。')
    } else if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) window.open(href, '_blank', 'noopener,noreferrer')
    else toast('链接需以 https://、mailto: 或 tel: 开头。')
  }
  return (
    <View.Provider
      value={{ doc, page, edit, db, select, selected, change, scale, follow, toast, preview, setLight }}
    >
      <article
        className="site"
        ref={root}
        style={{
          fontFamily: fontValue(doc.theme.font, fonts),
          background: doc.theme.bg,
          '--ink': doc.theme.accent,
          '--inv': 1 / scale,
        }}
      >
        {page.blocks.map((b) => (
          <Block key={b.id} b={b} />
        ))}
        {edit && !page.blocks.some((b) => !b.hidden) && (
          <div className="empty-page">
            <Layers size={46} />
            <h2>从一个组件开始</h2>
            <p>添加内容，或从左侧拖入组件。</p>
            <button onClick={add}>添加组件</button>
          </div>
        )}
      </article>
      {light && <Lightbox {...light} close={() => setLight(null)} />}
    </View.Provider>
  )
}
function Lightbox({ items, index, close }) {
  const [i, set] = useState(index)
  const step = (n) => set((v) => (v + n + items.length) % items.length)
  useEffect(() => {
    const keys = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        close()
      }
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', keys, true)
    return () => window.removeEventListener('keydown', keys, true)
  }, [items])
  const p = items[i]
  return (
    <div className="lightbox" onClick={close} role="dialog" aria-label="查看图片">
      <button className="close-light" aria-label="关闭图片" onClick={close}>
        <X />
      </button>
      {items.length > 1 && (
        <button
          aria-label="上一张"
          onClick={(e) => {
            e.stopPropagation()
            step(-1)
          }}
        >
          <ChevronLeft />
        </button>
      )}
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={p.src} alt={p.alt} />
        <figcaption>{p.alt}</figcaption>
      </figure>
      {items.length > 1 && (
        <button
          aria-label="下一张"
          onClick={(e) => {
            e.stopPropagation()
            step(1)
          }}
        >
          <ChevronRight />
        </button>
      )}
    </div>
  )
}
function Heading({ b }) {
  return (
    <h2 className="site-heading" style={{ color: b.headingColor, fontSize: b.headingSize }}>
      {b.title}
    </h2>
  )
}
function Logo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 52 34" width="46" height="32" fill="currentColor">
      <path d="M0 31 18.2 2l6 9.6L12 31zm17.4 0L33 6l16 25H38L33 23l-5.2 8z" />
    </svg>
  )
}
function Nav({ b }) {
  const { edit, follow } = useContext(View)
  const [open, set] = useState(false)
  return (
    <>
      <button className="site-brand" onClick={() => !edit && follow('#top')}>
        {b.showLogo && <Logo />}
        {b.brand}
      </button>
      <div className={'nav-links' + (open ? ' open' : '')} style={{ background: b.bg }}>
        {b.links.map(([label, href], i) => (
          <button
            key={i}
            onClick={() => {
              if (!edit) {
                set(false)
                follow(href)
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {b.contact && (
        <button
          className="site-contact"
          style={{ background: b.color, color: b.bg }}
          onClick={() => !edit && follow(b.href)}
        >
          {b.contact}
        </button>
      )}
      <button
        className="mobile-menu"
        aria-label="展开菜单"
        onClick={(e) => {
          e.stopPropagation()
          set(!open)
        }}
      >
        {open ? <X /> : <Menu />}
      </button>
    </>
  )
}
function Hero({ b }) {
  const [idx, set] = useState(0)
  useEffect(() => set(0), [b.src])
  const slides = [b.src, ...b.slides].filter(validImage)
  const i = idx % slides.length || 0
  return (
    <>
      {slides.length > 0 && (
        <img
          className="cover-image"
          alt=""
          style={{ objectPosition: b.position + '% center' }}
          src={slides[i]}
        />
      )}
      {slides.length > 0 && <div className="cover-shade" style={{ opacity: b.shade / 100 }} />}
      <div
        className="hero-stack"
        style={{ alignItems: { center: 'center', right: 'flex-end', left: 'flex-start' }[b.align] }}
      >
        {b.children.map((c) => (
          <Block key={c.id} b={c} parent={b} />
        ))}
      </div>
      {slides.length > 1 && (
        <div className="slides-ctrl" onClick={(e) => e.stopPropagation()}>
          <div className="slide-dots">
            {slides.map((s, k) => (
              <button
                key={k}
                className={k === i ? 'active' : ''}
                aria-label={'切换到第 ' + (k + 1) + ' 张背景'}
                onClick={() => set(k)}
              />
            ))}
          </div>
          <div className="slide-arrows">
            <button aria-label="上一张背景" onClick={() => set((i + slides.length - 1) % slides.length)}>
              <ChevronLeft />
            </button>
            <button aria-label="下一张背景" onClick={() => set((i + 1) % slides.length)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
function Gallery({ b }) {
  const { edit, setLight } = useContext(View)
  const items = b.children.filter((c) => !c.hidden)
  return (
    <>
      <div className="gallery-head">
        <Heading b={b} />
        {b.more && !!items.length && (
          <button onClick={() => !edit && setLight({ items, index: 0 })}>
            {b.more}
            <ChevronRight size={18} />
          </button>
        )}
      </div>
      <div className="photo-grid" style={{ '--cols': b.columns, gap: b.gap }}>
        {b.children.map((c) => (
          <Block key={c.id} b={c} parent={b} />
        ))}
      </div>
    </>
  )
}
function TableView({ b }) {
  const { db } = useContext(View)
  const [remote, set] = useState(null),
    [msg, info] = useState('')
  const [tick, refresh] = useState(0)
  const s = b.source
  useEffect(() => {
    if (s.mode !== 'remote') return
    let ok = true
    set(null)
    const load = () => {
      info('正在读取数据…')
      requestData(s)
        .then((d) => {
          if (ok) {
            set(d)
            info('')
          }
        })
        .catch((e) => ok && info('读取失败 · ' + e.message))
    }
    load()
    const t = Number(s.interval) >= 10 ? setInterval(load, Number(s.interval) * 1000) : null
    return () => {
      ok = false
      clearInterval(t)
    }
  }, [s.mode, s.url, s.path, s.interval, tick])
  const data = s.mode === 'database' ? db.value : s.mode === 'local' ? b.data : remote
  return (
    <>
      <Heading b={b} />
      {s.mode === 'remote' && msg && (
        <div className="table-error">
          {msg}{' '}
          <button onClick={() => refresh(tick + 1)}>
            <RefreshCw size={16} /> 重新加载
          </button>
        </div>
      )}
      {data && (
        <div className="table-scroll" style={{ borderRadius: b.radius }}>
          <table style={{ fontSize: b.size }}>
            <thead style={{ background: b.head }}>
              <tr>
                {data.cols.map((c, i) => (
                  <th key={i}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <tr key={i} style={{ background: b.stripe && i % 2 === 1 ? '#8888990a' : undefined }}>
                  {row.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!data.rows.length && <p>暂无记录</p>}
        </div>
      )}
    </>
  )
}
function FormView({ b }) {
  const { edit, preview, doc } = useContext(View)
  const [feedback, info] = useState(''),
    [busy, set] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (preview) return info('当前为预览模式，发布后的访客页可提交留言。')
    const form = e.currentTarget
    set(true)
    try {
      const response = await api('messages', 'POST', Object.fromEntries(new FormData(form)))
      form.reset()
      info(response.message)
    } catch (err) {
      info(err.message)
    } finally {
      set(false)
    }
  }
  if (!edit && !preview && doc.acceptMessages === false)
    return (
      <>
        <Heading b={b} />
        <p>当前已暂停接收新留言。</p>
      </>
    )
  return (
    <>
      <Heading b={b} />
      <p>{b.desc}</p>
      <form onSubmit={submit} inert={edit || undefined}>
        <input name="name" placeholder="你的姓名" aria-label="你的姓名" maxLength="80" required />
        <input name="contact" placeholder="邮箱或电话" aria-label="邮箱或电话" maxLength="160" required />
        <textarea
          name="body"
          aria-label="留言内容"
          placeholder="想聊点什么？"
          rows="4"
          maxLength="2000"
          required
        />
        <button disabled={busy}>{busy ? '发送中…' : b.submit}</button>
        {feedback && <span role="status">{feedback}</span>}
      </form>
    </>
  )
}
function InlineText({ b, editing, end }) {
  const ref = useRef(null)
  const Tag = ['h1', 'h2', 'h3', 'p'].includes(b.tag) ? b.tag : 'span'
  useEffect(() => {
    if (editing) {
      const el = ref.current
      el.innerText = b.text
      el.focus({ preventScroll: true })
      const sel = getSelection(),
        range = document.createRange()
      range.selectNodeContents(el)
      sel.removeAllRanges()
      sel.addRange(range)
    }
  }, [editing])
  if (!editing) return <Tag className="in-text">{b.text || '\u00a0'}</Tag>
  return (
    <Tag
      ref={ref}
      className="in-text"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      onBlur={(e) => end(e.currentTarget.innerText)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.stopPropagation()
          end(b.text)
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}
function Block({ b, parent }) {
  const { edit, select, selected, change, follow, scale, setLight } = useContext(View)
  const [inline, setInline] = useState(false)
  if (b.hidden) return null
  const selectedNow = edit && selected === b.id
  const text = ['text', 'button', 'footer'].includes(b.type)
  const style = {
    backgroundColor: b.bg,
    opacity: b.opacity / 100,
    color: b.color,
    marginTop: b.mt,
    marginBottom: b.mb,
    fontFamily: fontValue(b.font, fonts),
    fontWeight: b.weight,
    fontStyle: b.italic ? 'italic' : undefined,
    textDecoration: b.underline ? 'underline' : undefined,
    lineHeight: b.line,
    letterSpacing: b.spacing,
    textAlign: b.type === 'hero' ? undefined : b.align,
    paddingInline: b.type === 'button' ? b.px : b.px != null ? b.px + '%' : undefined,
    paddingBlock: b.py,
    fontSize: text ? b.size : undefined,
    borderRadius: b.type === 'table' ? undefined : b.radius,
    width: b.width ? b.width + '%' : undefined,
    minHeight: b.type === 'hero' || b.type === 'nav' ? b.height : undefined,
    height: b.type === 'image' || b.type === 'line' ? b.height : undefined,
    '--size': b.size ? b.size + 'px' : undefined,
  }
  if (b.type === 'line') style.backgroundColor = b.color
  if (b.type === 'box') {
    style.gap = b.gap
    style.flexDirection = b.direction
    style.alignItems = b.align === 'center' ? 'center' : b.align === 'right' ? 'flex-end' : 'flex-start'
  }
  if (b.type === 'image') style.display = 'block'
  const onClick = (e) => {
    if (edit) {
      e.stopPropagation()
      if (!inline) {
        e.preventDefault()
        select(b.id)
      }
      return
    }
    if (b.href && b.type !== 'nav') {
      e.stopPropagation()
      follow(b.href)
    } else if (b.type === 'image') {
      e.stopPropagation()
      const items = parent?.type === 'gallery' ? parent.children.filter((c) => !c.hidden) : [b]
      setLight({ items, index: items.findIndex((c) => c.id === b.id) })
    }
  }
  const resize = (e, direction) => {
    e.stopPropagation()
    e.preventDefault()
    const startX = e.clientX,
      startY = e.clientY
    const move = (event) => {
      const d = ((event.clientX - startX) * direction[0] + (event.clientY - startY) * direction[1]) / scale
      if (text) change(b.id, { size: Math.max(10, Math.min(160, Math.round(b.size + d / 3))) }, 'drag')
      else
        change(
          b.id,
          {
            height: Math.max(
              60,
              Math.min(1400, Math.round(b.height + ((event.clientY - startY) * direction[1]) / scale)),
            ),
          },
          'drag',
        )
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  const clickable = !edit && (b.type === 'image' || (b.href && b.type !== 'nav'))
  return (
    <section
      data-node={b.id}
      data-kind={b.type}
      style={style}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      className={
        'unit unit-' +
        b.type +
        (edit ? ' editing' : '') +
        (selectedNow ? ' current' : '') +
        (clickable ? ' clickable' : '') +
        (inline ? ' writing' : '')
      }
      onClick={onClick}
      onKeyDown={(e) => {
        if (clickable && ['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          onClick(e)
        }
      }}
      onDoubleClick={(e) => {
        if (edit) {
          e.stopPropagation()
          if (text) setInline(true)
        }
      }}
    >
      {b.type === 'nav' && <Nav b={b} />}
      {b.type === 'hero' && <Hero b={b} />}
      {text && (
        <InlineText
          b={b}
          editing={inline && selectedNow}
          end={(value) => {
            setInline(false)
            if (value !== b.text) change(b.id, { text: value })
          }}
        />
      )}
      {b.type === 'image' && (
        <img
          src={validImage(b.src) ? b.src : undefined}
          alt={b.alt}
          draggable="false"
          style={{ objectFit: b.fit, objectPosition: b.position + '% center' }}
        />
      )}
      {b.type === 'gallery' && <Gallery b={b} />}
      {b.type === 'form' && <FormView b={b} />}
      {b.type === 'table' && <TableView b={b} />}
      {b.type === 'box' && b.children.map((c) => <Block key={c.id} b={c} parent={b} />)}
      {selectedNow && (
        <div className="outline" aria-hidden="true">
          <span className="outline-name">
            {text ? <Type size={13} /> : b.type === 'image' ? <Photo size={13} /> : <Layers size={13} />}
            {b.name}
          </span>
          {(text || ['hero', 'image'].includes(b.type)) &&
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map((d, i) => <i key={i} onPointerDown={(e) => resize(e, d)} />)}
        </div>
      )}
    </section>
  )
}
