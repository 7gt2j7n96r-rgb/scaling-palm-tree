import { useState } from 'react'
import {
  Zap,
  SlidersHorizontal,
  Copy,
  Trash2,
  Italic,
  Underline,
  AlignLeft,
  AlignRight,
  AlignCenter,
  AlignJustify,
  MoveVertical,
  MoveHorizontal,
  ImagePlus,
  Plus,
  Minus,
  Palette,
  Table2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import {
  useStudio,
  IconBtn,
  Field,
  Input,
  Color,
  Num,
  Range,
  Tabs,
  Fold,
  Select,
  LinkField,
  icons,
} from './ui.jsx'
import { fonts } from './model.mjs'
import { validImage } from './api.js'
const names = Object.keys(fonts)
export function ThemeFields() {
  const { doc, edit } = useStudio()
  const set = (patch) => edit((d) => Object.assign(d.theme, patch), 'theme-' + Object.keys(patch)[0])
  return (
    <>
      <Field name="默认字体">
        <Select label="全局字体" value={doc.theme.font} options={names} onChange={(font) => set({ font })} />
      </Field>
      <Field name="页面背景">
        <Color label="页面背景" value={doc.theme.bg} onChange={(bg) => set({ bg })} />
      </Field>
      <Field name="标题与按钮主色">
        <Color label="全局主色" value={doc.theme.accent} onChange={(accent) => set({ accent })} />
      </Field>
      <p className="note">继承全局字体的文字会同步更新。单独设置的样式会保留。</p>
    </>
  )
}
function Typography({ b, set }) {
  const { doc } = useStudio()
  return (
    <Fold label="文字样式">
      <div className="font-picker">
        <span>Aa</span>
        <Select
          label="字体"
          options={[['继承', doc.theme.font + '  ·  全局'], ...names]}
          value={b.font || '继承'}
          onChange={(font) => set({ font })}
        />
      </div>
      <div className="two">
        <Field name="字重">
          <Select
            label="字重"
            options={[
              [300, '细体'],
              [400, '常规'],
              [500, '中等'],
              [600, '半粗体'],
              [700, '粗体'],
              [900, '特粗体'],
            ]}
            value={b.weight || 400}
            onChange={(v) => set({ weight: +v })}
          />
        </Field>
        <Field name="字号">
          <Num value={b.size} min={8} max={180} label="字号" unit="px" onChange={(size) => set({ size })} />
        </Field>
      </div>
      <div className="two">
        <Field name="行高">
          <Num
            value={b.line ?? 1.5}
            min={0.6}
            max={5}
            step={0.05}
            label="行高"
            icon={MoveVertical}
            onChange={(line) => set({ line })}
          />
        </Field>
        <Field name="字间距">
          <Num
            value={b.spacing || 0}
            min={-8}
            max={60}
            label="字间距"
            unit="px"
            icon={MoveHorizontal}
            onChange={(spacing) => set({ spacing })}
          />
        </Field>
      </div>
      <div className="formats">
        <div className="seg">
          {[
            ['left', AlignLeft, '左对齐'],
            ['center', AlignCenter, '居中'],
            ['right', AlignRight, '右对齐'],
            ['justify', AlignJustify, '两端对齐'],
          ].map(([value, icon, label]) => (
            <IconBtn
              key={value}
              label={label}
              icon={icon}
              active={(b.align || 'left') === value}
              onClick={() =>
                set({ align: value, ...(b.type === 'text' && value !== 'left' ? { width: 100 } : {}) })
              }
            />
          ))}
        </div>
        <div className="seg">
          <IconBtn icon={Italic} active={b.italic} label="斜体" onClick={() => set({ italic: !b.italic })} />
          <IconBtn
            icon={Underline}
            active={b.underline}
            label="下划线"
            onClick={() => set({ underline: !b.underline })}
          />
        </div>
      </div>
    </Fold>
  )
}
function Photos({ b, set }) {
  const { open } = useStudio()
  return (
    <Fold label={b.type === 'hero' ? '背景图片' : '图片设置'}>
      <button className="photo-preview" onClick={() => open('pick')}>
        {validImage(b.src) && <img src={b.src} alt="当前图片" />}
        <span>
          <ImagePlus size={16} />
          更换图片
        </span>
      </button>
      {b.type === 'image' ? (
        <>
          <Field name="图片描述">
            <Input value={b.alt} onChange={(alt) => set({ alt })} />
          </Field>
          <Field name="填充方式">
            <Select
              value={b.fit}
              options={[
                ['cover', '裁剪铺满'],
                ['contain', '完整显示'],
                ['fill', '拉伸填充'],
              ]}
              onChange={(fit) => set({ fit })}
            />
          </Field>
        </>
      ) : (
        <>
          {b.src && (
            <button className="text-btn" onClick={() => set({ src: '', slides: [] })}>
              移除所有背景图，使用纯色
            </button>
          )}
          <Range label="遮罩深度" value={b.shade} onChange={(shade) => set({ shade })} />
          <div className="field">
            <span>其他轮播图片</span>
            <div className="slides-pick">
              {b.slides.map((src, i) => (
                <div key={i}>
                  <img src={validImage(src) ? src : undefined} alt="轮播图片" />
                  <button title="移除" onClick={() => set({ slides: b.slides.filter((_, j) => i !== j) })}>
                    ×
                  </button>
                </div>
              ))}
              <button title="添加轮播图" onClick={() => open('slide')}>
                <Plus size={18} />
              </button>
            </div>
          </div>
        </>
      )}
      <Range label="水平焦点" value={b.position} onChange={(position) => set({ position })} />
    </Fold>
  )
}
function Links({ b, set }) {
  return (
    <Fold label="菜单链接">
      {b.links.map(([name, href], i) => {
        const patch = (a, c) => set({ links: b.links.map((v, j) => (i === j ? [a, c] : v)) })
        return (
          <div className="nav-entry" key={i}>
            <div className="row">
              <Input value={name} onChange={(v) => patch(v, href)} />
              <IconBtn
                icon={Minus}
                label="移除导航链接"
                onClick={() => set({ links: b.links.filter((_, j) => j !== i) })}
              />
            </div>
            <LinkField value={href} onChange={(v) => patch(name, v)} />
          </div>
        )
      })}
      <button className="btn" onClick={() => set({ links: [...b.links, ['新链接', '#top']] })}>
        <Plus />
        添加链接
      </button>
      <Field name="右侧按钮">
        <Input value={b.contact} onChange={(contact) => set({ contact })} />
      </Field>
      <LinkField value={b.href} onChange={(href) => set({ href })} />
    </Fold>
  )
}
export function Inspector() {
  const { found, change, duplicate, remove, move, open, add } = useStudio()
  const [tab, choose] = useState('style')
  if (!found)
    return (
      <>
        <div className="prop-head">
          <Palette size={19} />
          全局样式
        </div>
        <Fold label="页面外观">
          <ThemeFields />
        </Fold>
        <p className="note pad">点选画布中的任意组件，可单独设置样式和内容。</p>
      </>
    )
  const b = found.block,
    t = b.type,
    Icon = icons[t]
  const set = (patch) => change(b.id, patch, Object.keys(patch)[0])
  const text = ['text', 'button', 'footer'].includes(t)
  const num = (k, label, unit = 'px', min = 0, max = 1500) => (
    <Field name={label}>
      <Num
        value={b[k] || 0}
        min={min}
        max={max}
        label={label}
        unit={unit}
        onChange={(v) => set({ [k]: v })}
      />
    </Field>
  )
  const input = (k, label, area = false) => (
    <Field name={label}>
      <Input area={area} aria-label={label} value={b[k]} onChange={(v) => set({ [k]: v })} />
    </Field>
  )
  const color = (k, label, defaultValue) => (
    <Field name={label}>
      <Color label={label} value={b[k] || defaultValue} onChange={(v) => set({ [k]: v })} />
    </Field>
  )
  return (
    <>
      <Tabs
        value={tab}
        onChange={choose}
        items={[
          ['style', '样式', SlidersHorizontal],
          ['link', '交互', Zap],
        ]}
      />
      <div className="scroll inspector-scroll">
        <div className="prop-head">
          <Icon size={18} />
          <strong>{b.name}</strong>
          <IconBtn icon={Copy} onClick={duplicate} label="复制组件" />
          <IconBtn icon={Trash2} label="删除组件" onClick={remove} className="danger" />
        </div>
        {tab === 'link' ? (
          <>
            {t === 'nav' ? (
              <Links b={b} set={set} />
            ) : (
              <Fold label="点击动作">
                {t === 'form' ? (
                  <>
                    <div className="note">发布后，访客的留言会写入当前服务器的数据库。</div>
                    <button className="btn" onClick={() => open('inbox')}>
                      查看留言
                    </button>
                  </>
                ) : t === 'table' ? (
                  <button className="btn" onClick={() => open('table')}>
                    配置数据源
                  </button>
                ) : (
                  <>
                    <LinkField value={b.href} onChange={(href) => set({ href })} />
                    <p className="note">
                      {t === 'image' && !b.href
                        ? '未设置跳转时，点击图片可放大查看。'
                        : '在预览模式中测试点击效果。'}
                    </p>
                  </>
                )}
              </Fold>
            )}
          </>
        ) : (
          <>
            {text && <div className="prop-text">{input('text', '文本内容', true)}</div>}
            {text && <Typography b={b} set={set} />}
            {['hero', 'image'].includes(t) && <Photos b={b} set={set} />}
            {t === 'nav' && (
              <>
                <Fold label="导航内容">
                  {input('brand', '品牌名')}
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={b.showLogo}
                      onChange={(e) => set({ showLogo: e.target.checked })}
                    />
                    显示山形标志
                  </label>
                </Fold>
                <Links b={b} set={set} />
              </>
            )}
            {b.title !== undefined && (
              <Fold label="区块内容">
                {input('title', '区块标题')}
                {t === 'form' && (
                  <>
                    {input('desc', '描述', true)}
                    {input('submit', '提交按钮')}
                    <button className="btn" onClick={() => open('inbox')}>
                      查看访客留言
                    </button>
                  </>
                )}
                {t === 'table' && (
                  <>
                    <button className="btn soft" onClick={() => open('table')}>
                      <Table2 />
                      编辑表格与数据源
                    </button>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={b.stripe}
                        onChange={(e) => set({ stripe: e.target.checked })}
                      />
                      隔行底色
                    </label>
                    {num('size', '表格字号', 'px', 10, 60)}
                    {color('head', '表头填充')}
                  </>
                )}
                {t === 'gallery' && (
                  <>
                    {input('more', '查看按钮')}
                    <div className="two">
                      {num('columns', '列数', '', 1, 6)}
                      {num('gap', '间距')}
                    </div>
                    <button className="btn" onClick={() => open('galleryPhoto')}>
                      <Plus />
                      添加图片
                    </button>
                  </>
                )}
              </Fold>
            )}
            {['box', 'hero'].includes(t) && (
              <Fold label="内容布局">
                <Select
                  options={[
                    ['left', '靠左'],
                    ['center', '居中'],
                    ['right', '靠右'],
                  ]}
                  value={b.align}
                  onChange={(align) => set({ align })}
                />
                {t === 'box' && (
                  <>
                    <Select
                      options={[
                        ['column', '纵向排列'],
                        ['row', '横向排列'],
                      ]}
                      value={b.direction}
                      onChange={(direction) => set({ direction })}
                    />
                    {num('gap', '组件间距')}
                  </>
                )}
                <div className="two">
                  <button className="btn" onClick={() => add('text', b.id)}>
                    <Plus />
                    文本
                  </button>
                  <button className="btn" onClick={() => add('button', b.id)}>
                    <Plus />
                    按钮
                  </button>
                </div>
                {t === 'box' && (
                  <button className="btn" onClick={() => add('image', b.id)}>
                    <ImagePlus />
                    添加图片
                  </button>
                )}
              </Fold>
            )}
            <Fold label="外观">
              {b.color && color('color', t === 'line' ? '线条颜色' : '文字颜色')}
              {b.title !== undefined && color('headingColor', '标题颜色', '#191C22')}
              <Range label="不透明度" value={b.opacity} onChange={(opacity) => set({ opacity })} />
              {t !== 'line' && (
                <div className="field">
                  <div className="flex-between">
                    <span>背景填充</span>
                    <IconBtn
                      size={15}
                      label={b.bg ? '移除背景' : '添加背景色'}
                      icon={b.bg ? Minus : Plus}
                      onClick={() => set({ bg: b.bg ? '' : '#F2F3F6' })}
                    />
                  </div>
                  {b.bg && <Color label="背景填充" value={b.bg} onChange={(bg) => set({ bg })} />}
                </div>
              )}
              {num('radius', '圆角', 'px', 0, 600)}
            </Fold>
            <Fold label="尺寸与间距">
              {b.height !== undefined && num('height', '高度', 'px', 1, 2000)}
              {text && (
                <Range label="宽度（0 为自适应）" value={b.width || 0} onChange={(width) => set({ width })} />
              )}
              <div className="two">
                {num('mt', '上外边距', 'px', -120, 600)}
                {num('mb', '下外边距', 'px', -120, 600)}
              </div>
              <div className="two">
                {num('px', '水平内边距', t === 'button' ? 'px' : '%', 0, t === 'button' ? 200 : 45)}
                {num('py', '垂直内边距')}
              </div>
            </Fold>
            <Fold label="图层设置" open={false}>
              {input('name', '图层名称')}
              <div className="two">
                <button className="btn" disabled={!found.index} onClick={() => move(-1)}>
                  <ChevronUp />
                  上移
                </button>
                <button
                  className="btn"
                  disabled={found.index === found.items.length - 1}
                  onClick={() => move(1)}
                >
                  <ChevronDown />
                  下移
                </button>
              </div>
            </Fold>
          </>
        )}
      </div>
    </>
  )
}
