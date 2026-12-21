import { createContext, useContext, useState, useEffect, useRef } from 'react'
import {
  Type,
  Image,
  PanelTop,
  GalleryHorizontalEnd,
  LayoutGrid,
  SquareMousePointer,
  Table2,
  Minus,
  MessageSquare,
  PanelBottom,
  ChevronDown,
  Box,
  X,
  Plus,
  Trash2,
} from 'lucide-react'

export const Studio = createContext(null)
export const useStudio = () => useContext(Studio)
export const icons = {
  nav: PanelTop,
  hero: GalleryHorizontalEnd,
  text: Type,
  image: Image,
  gallery: LayoutGrid,
  button: SquareMousePointer,
  table: Table2,
  footer: PanelBottom,
  line: Minus,
  form: MessageSquare,
  box: Box,
}
export function IconBtn({ icon: Icon, label, size = 17, active, className = '', ...props }) {
  return (
    <button
      type="button"
      className={'icon-btn ' + className + (active ? ' active' : '')}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={size} />
    </button>
  )
}
export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs">
      {items.map(([key, label, Icon]) => (
        <button key={key} className={key === value ? 'chosen' : ''} onClick={() => onChange(key)}>
          {Icon && <Icon size={16} />}
          {label}
        </button>
      ))}
    </div>
  )
}
export function Field({ name, children, inline = false }) {
  return (
    <label className={'field' + (inline ? ' inline' : '')}>
      {name && <span>{name}</span>}
      {children}
    </label>
  )
}
export function Input({ value, onChange, area = false, ...props }) {
  const Tag = area ? 'textarea' : 'input'
  return <Tag className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
}
export function Num({ value, onChange, min = 0, max = 1500, step = 1, unit, icon: Icon, label }) {
  const [raw, set] = useState(null)
  const clean = (n) => Math.min(max, Math.max(min, Number(n)))
  return (
    <div className="num control" title={label}>
      {Icon && <Icon size={16} />}
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={raw ?? value ?? 0}
        onChange={(e) => {
          const v = e.target.value
          set(v)
          if (v !== '' && isFinite(v) && v >= min && v <= max) onChange(Number(v))
        }}
        onBlur={() => {
          if (raw !== null && raw !== '' && isFinite(raw) && clean(raw) !== value) onChange(clean(raw))
          set(null)
        }}
      />
      {unit && <span>{unit}</span>}
    </div>
  )
}
export function Select({ options, value, onChange, label }) {
  return (
    <select className="input" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((item) =>
        Array.isArray(item) ? (
          <option value={item[0]} key={item[0]}>
            {item[1]}
          </option>
        ) : (
          <option key={item}>{item}</option>
        ),
      )}
    </select>
  )
}
export function Color({ value = '#FFFFFF', onChange, label = '颜色' }) {
  const [raw, set] = useState(null)
  return (
    <div className="color-field control">
      <label className="color-dot" style={{ background: value }}>
        <input
          aria-label={label}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
        />
      </label>
      <input
        aria-label={label + '十六进制'}
        type="text"
        value={raw ?? value.toUpperCase()}
        onBlur={() => set(null)}
        maxLength={7}
        onChange={(e) => {
          const next = e.target.value
          set(next)
          if (/^#?[0-9A-Fa-f]{6}$/.test(next)) onChange('#' + next.replace('#', '').toUpperCase())
        }}
      />
    </div>
  )
}
export function Range({ label, value, onChange, min = 0, max = 100, unit = '%' }) {
  return (
    <Field name={label}>
      <div className="range-row">
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(+e.target.value)}
          style={{ '--percent': ((value - min) * 100) / (max - min) + '%' }}
        />
        <Num label={label} unit={unit} value={value} min={min} max={max} onChange={onChange} />
      </div>
    </Field>
  )
}
export function Fold({ label, children, open = true }) {
  const [shown, set] = useState(open)
  return (
    <section className="fold">
      <button className="fold-title" onClick={() => set(!shown)} aria-expanded={shown}>
        {label}
        <ChevronDown size={15} className={shown ? '' : 'turn'} />
      </button>
      {shown && <div className="fold-body">{children}</div>}
    </section>
  )
}
export function LinkField({ value = '', onChange }) {
  const { page, doc } = useStudio()
  const list = [
    ['', '无操作'],
    ['#top', '回到顶部'],
    ...page.blocks.map((n) => ['#' + n.id, '滚动到 · ' + n.name]),
    ...doc.pages.map((p) => ['page:' + p.id, '页面 · ' + p.name]),
    ['custom', '网址 / 邮件 / 电话'],
  ]
  const mode = list.some(([k]) => k === value) ? value : 'custom'
  return (
    <>
      <Select
        options={list}
        value={mode}
        onChange={(v) => onChange(v === 'custom' ? 'https://' : v)}
        label="点击跳转"
      />
      {mode === 'custom' && (
        <Input value={value} onChange={onChange} placeholder="https://…" aria-label="自定义链接" />
      )}
    </>
  )
}
export function Modal({ title, children, wide = false, foot, close }) {
  const ref = useRef()
  useEffect(() => {
    const prev = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    return () => {
      dialog.close()
      prev?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={'dialog' + (wide ? ' wide' : '')}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = e.target.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
        }
      }}
    >
      <header>
        <h2>{title}</h2>
        <IconBtn label="关闭" icon={X} onClick={close} />
      </header>
      <div className="modal-body">{children}</div>
      {foot && <footer>{foot}</footer>}
    </dialog>
  )
}
export function TableGrid({ data, onChange }) {
  const update = (fn) => {
    const next = structuredClone(data)
    fn(next)
    onChange(next)
  }
  const { cols, rows } = data
  return (
    <div className="edit-table">
      <div className="grid-tools">
        <span>
          {rows.length} 行 · {cols.length} 列
        </span>
        <button
          className="btn small"
          disabled={rows.length >= 1000}
          onClick={() => update((n) => n.rows.push(n.cols.map(() => '')))}
        >
          <Plus />
          添加行
        </button>
        <button
          className="btn small"
          disabled={cols.length >= 40}
          onClick={() =>
            update((n) => {
              n.cols.push('新列')
              n.rows.forEach((r) => r.push(''))
            })
          }
        >
          <Plus />
          添加列
        </button>
      </div>
      <div className="data-scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c, j) => (
                <th key={j}>
                  <div>
                    <input
                      aria-label={'列名 ' + (j + 1)}
                      value={c}
                      onChange={(e) => update((n) => (n.cols[j] = e.target.value))}
                    />
                    <IconBtn
                      label={'删除第 ' + (j + 1) + ' 列'}
                      icon={X}
                      disabled={cols.length < 2}
                      size={14}
                      onClick={() =>
                        update((n) => {
                          n.cols.splice(j, 1)
                          n.rows.forEach((r) => r.splice(j, 1))
                        })
                      }
                    />
                  </div>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>
                    <input
                      aria-label={'第 ' + (i + 1) + ' 行 ' + cols[j]}
                      value={v}
                      onChange={(e) => update((n) => (n.rows[i][j] = e.target.value))}
                    />
                  </td>
                ))}
                <td>
                  <IconBtn
                    icon={Trash2}
                    label={'删除第 ' + (i + 1) + ' 行'}
                    size={15}
                    onClick={() => update((n) => n.rows.splice(i, 1))}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
