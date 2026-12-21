import { logout } from './api.js'
import { useState } from 'react'
import {
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  CloudCheck,
  CloudOff,
  RefreshCw,
  Database,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronRight,
  Upload,
  Download,
  Plus,
  Palette,
  Layers,
  Boxes,
  Image,
  PanelLeft,
  PanelRight,
  Settings2,
  Home,
  ChevronsDownUp,
  ChevronsUpDown,
  Check,
  FileText,
  Send,
  Keyboard,
  X,
  ImagePlus,
  PencilLine,
  LayoutTemplate,
  CircleHelp,
  LogOut,
} from 'lucide-react'
import { useStudio, IconBtn, Tabs, icons } from './ui.jsx'
import { pictures, labels } from './model.mjs'
import { local, validImage, download } from './api.js'
export const devices = [
  ['desktop', Monitor, '桌面端', 1200],
  ['tablet', Tablet, '平板端', 768],
  ['phone', Smartphone, '手机端', 390],
]
export function Pop({ name, children, trigger, align = '' }) {
  const { menu, setMenu } = useStudio()
  return (
    <div className={'pop ' + align} onClick={(e) => e.stopPropagation()}>
      <button
        className={'pop-trigger ' + (menu === name ? 'open' : '')}
        onClick={() => setMenu(menu === name ? '' : name)}
      >
        {trigger}
        <ChevronDown size={14} />
      </button>
      {menu === name && (
        <div className="pop-menu" onClick={() => setMenu('')}>
          {children}
        </div>
      )}
    </div>
  )
}
export function Toolbar() {
  const {
    doc,
    status,
    open,
    undo,
    redo,
    history,
    preview,
    togglePreview,
    device,
    chooseDevice,
    zoom,
    setZoom,
    scale,
    setDrawer,
    retry,
    importRef,
  } = useStudio()
  return (
    <header className="toolbar">
      <div className="toolbar-left">
        <button className="logo" title="项目与模板" onClick={() => open('pages')}>
          <img src="./assets/logo.svg" alt="" />
          <b>PageKit</b>
        </button>
        <span className="divider" />
        <Pop name="project" trigger={<strong>{doc.title}</strong>}>
          <button onClick={() => open('rename')}>
            <PencilLine />
            重命名项目
          </button>
          <button onClick={() => open('pages')}>
            <FileText />
            页面管理
          </button>
          <button onClick={() => open('newPage')}>
            <LayoutTemplate />
            添加模板页
          </button>
          <hr />
          <button onClick={() => download(doc.title, doc)}>
            <Download />
            导出模板 JSON
          </button>
          <button onClick={() => importRef.current.click()}>
            <Upload />
            导入模板 JSON
          </button>
          <hr />
          <button onClick={() => open('help')}>
            <CircleHelp />
            使用帮助
          </button>
          <button onClick={logout}>
            <LogOut />
            退出登录
          </button>
        </Pop>
        <button
          className={'saved ' + (status === 'error' ? 'warning' : '')}
          onClick={retry}
          title={
            status === 'error'
              ? '保存失败，点击查看详情'
              : local
                ? '仅保存在此浏览器，启动服务以使用后端'
                : '点击立即保存到数据库'
          }
        >
          {status === 'error' ? (
            <CloudOff size={17} />
          ) : status === 'saved' ? (
            <CloudCheck size={17} />
          ) : (
            <RefreshCw size={15} />
          )}
          <span>
            {status === 'saved'
              ? local
                ? '本地已存'
                : '云端已存'
              : status === 'error'
                ? '保存失败'
                : '保存中'}
          </span>
        </button>
      </div>
      <div className="toolbar-center">
        {!preview && (
          <>
            <div className="history">
              <IconBtn
                icon={Undo2}
                label="撤销 (Ctrl+Z)"
                size={18}
                disabled={!history.prev.length}
                onClick={undo}
              />
              <IconBtn
                icon={Redo2}
                label="重做 (Ctrl+Y)"
                size={18}
                disabled={!history.next.length}
                onClick={redo}
              />
            </div>
            <span className="divider" />
          </>
        )}
        <div className="seg devices">
          {devices.map(([key, Icon, label]) => (
            <IconBtn
              key={key}
              icon={Icon}
              size={18}
              label={label}
              onClick={() => chooseDevice(key)}
              active={key === device}
            />
          ))}
        </div>
        {!preview && (
          <Pop name="zoom" trigger={Math.round(scale * 100) + '%'} align="zoom-menu">
            {[
              [0, '适应画布'],
              [0.5, '50%'],
              [0.75, '75%'],
              [1, '100%'],
              [1.25, '125%'],
              [1.5, '150%'],
            ].map(([v, l]) => (
              <button key={v} onClick={() => setZoom(v)}>
                {l}
                {zoom === v && <Check />}
              </button>
            ))}
          </Pop>
        )}
      </div>
      <div className="toolbar-right">
        {preview ? (
          <button className="btn" onClick={togglePreview}>
            <X />
            退出预览
          </button>
        ) : (
          <>
            <button className="btn plain" title="后端配置" onClick={() => open('backend')}>
              <Database />
              <span>后端配置</span>
            </button>
            <button className="btn preview-btn" title="预览" onClick={togglePreview}>
              <Eye />
              <span>预览</span>
            </button>
            <button className="btn primary publish" aria-label="发布" onClick={() => open('publish')}>
              <Send />
              <span>发布</span>
            </button>
          </>
        )}
      </div>
    </header>
  )
}
export function Left() {
  const { leftTab, setLeftTab, page, open, doc, selected, add, pick, select, folded, setFolded, loadImage } =
    useStudio()
  const all = page.blocks.filter((b) => b.children).map((b) => b.id)
  return (
    <>
      <Tabs
        value={leftTab}
        onChange={setLeftTab}
        items={[
          ['layers', '图层', Layers],
          ['add', '组件', Boxes],
          ['files', '素材', Image],
        ]}
      />
      <div className="scroll panel-body">
        {leftTab === 'layers' ? (
          <>
            <div className="page-pick">
              <Pop
                name="page"
                trigger={
                  <>
                    <Home size={16} />
                    <strong>{page.name}</strong>
                  </>
                }
              >
                {doc.pages.map((p) => (
                  <PageChoice key={p.id} p={p} />
                ))}
                <hr />
                <button onClick={() => open('pages')}>
                  <Settings2 />
                  页面管理
                </button>
              </Pop>
              <IconBtn label="新建页面" icon={Plus} onClick={() => open('newPage')} size={18} />
            </div>
            <div className="layer-caption">
              页面图层
              <IconBtn
                icon={folded.length ? ChevronsUpDown : ChevronsDownUp}
                label={folded.length ? '全部展开' : '全部折叠'}
                size={15}
                onClick={() => setFolded(folded.length ? [] : all)}
              />
            </div>
            <Tree nodes={page.blocks} />
            {!page.blocks.length && <p className="note pad">还没有图层，请先添加组件。</p>}
            <button className="add-layer" onClick={() => setLeftTab('add')}>
              <Plus size={15} />
              添加组件
            </button>
          </>
        ) : leftTab === 'add' ? (
          <div className="library">
            {[
              ['基础组件', ['text', 'button', 'image', 'table', 'line', 'box']],
              ['页面区块', ['nav', 'hero', 'gallery', 'form', 'footer']],
            ].map(([title, keys]) => (
              <section key={title}>
                <h3>{title}</h3>
                <div className="components">
                  {keys.map((t) => {
                    const Icon = icons[t]
                    return (
                      <button
                        key={t}
                        draggable
                        title={'添加' + labels[t]}
                        onDragStart={(e) => e.dataTransfer.setData('pagekit/new', t)}
                        onClick={() => add(t)}
                      >
                        <Icon size={22} />
                        {labels[t]}
                      </button>
                    )
                  })}
                </div>
              </section>
            ))}
            <div className="note">点击插入到选中区块下方，也可以拖到画布指定位置。</div>
          </div>
        ) : (
          <div className="library">
            <button className="btn soft full" onClick={() => loadImage('library')}>
              <ImagePlus />
              上传图片
            </button>
            <h3>图片素材</h3>
            <div className="pic-grid">
              {[...doc.assets, ...pictures].map((p) => (
                <button key={p.id} title={p.name} onClick={() => pick(p)}>
                  <img src={validImage(p.src) ? p.src : undefined} alt={p.name} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
            <p className="note">选中图片或横幅后点击素材即可替换。选中其他组件时会插入新图片。</p>
          </div>
        )}
      </div>
      <div className="side-bottom">
        <button onClick={() => open('theme')}>
          <Palette size={17} />
          全局样式
        </button>
        <IconBtn label="使用帮助与快捷键" icon={CircleHelp} onClick={() => open('help')} size={18} />
      </div>
    </>
  )
}
function PageChoice({ p }) {
  const { go, page } = useStudio()
  return (
    <button onClick={() => go(p.id)}>
      <FileText />
      {p.name}
      {p.id === page.id && <Check />}
    </button>
  )
}
function Tree({ nodes, depth = 0 }) {
  const { selected, select, change, drop, folded, setFolded, remove, duplicate } = useStudio()
  const [over, mark] = useState('')
  return nodes.map((b) => {
    const Icon = icons[b.type],
      active = b.id === selected,
      collapsed = folded.includes(b.id)
    const toggle = () => setFolded((a) => (collapsed ? a.filter((id) => id !== b.id) : [...a, b.id]))
    return (
      <div key={b.id} className={'tree-node' + (b.hidden ? ' invisible' : '')}>
        <div
          data-layer={b.id}
          className={'layer' + (active ? ' current' : '') + (over === b.id ? ' drop-above' : '')}
          style={{ '--depth': depth }}
          draggable
          onDragStart={(e) => e.dataTransfer.setData('pagekit/id', b.id)}
          onDragOver={(e) => {
            e.preventDefault()
            mark(b.id)
          }}
          onDragLeave={() => mark('')}
          onDrop={(e) => {
            mark('')
            drop(e, b.id, true)
          }}
        >
          {b.children?.length ? (
            <IconBtn
              size={14}
              className="twist"
              label={(collapsed ? '展开' : '折叠') + b.name}
              icon={collapsed ? ChevronRight : ChevronDown}
              onClick={toggle}
            />
          ) : (
            <span className="twist" />
          )}
          <button className="layer-main" onClick={() => select(b.id, true)}>
            <Icon size={16} />
            <span>{b.name}</span>
          </button>
          <IconBtn
            size={15}
            className="visibility"
            icon={b.hidden ? EyeOff : Eye}
            label={(b.hidden ? '显示' : '隐藏') + b.name}
            onClick={() => change(b.id, { hidden: !b.hidden })}
          />
        </div>
        {!collapsed && b.children?.length > 0 && (
          <div className="tree-children" style={{ '--depth': depth }}>
            <Tree nodes={b.children} depth={depth + 1} />
          </div>
        )}
      </div>
    )
  })
}
export function StatusBar() {
  const { found, page, open, select, setDrawer, doc } = useStudio()
  return (
    <footer className="status-bar">
      <button className="compact" onClick={() => setDrawer('left')}>
        <PanelLeft size={17} />
        图层 / 组件
      </button>
      <div className="crumbs">
        <button onClick={() => open('pages')}>
          <Home size={14} />
          {page.name}
        </button>
        {found?.parent && (
          <>
            <ChevronRight />
            <button onClick={() => select(found.parent.id, true)}>{found.parent.name}</button>
          </>
        )}
        {found && (
          <>
            <ChevronRight />
            <span>{found.block.name}</span>
          </>
        )}
      </div>
      <button className="keyboard" title="快捷键" onClick={() => open('help')}>
        <Keyboard size={17} />
      </button>
      <button className="compact" onClick={() => setDrawer('right')}>
        <PanelRight size={17} />
        属性
      </button>
    </footer>
  )
}
