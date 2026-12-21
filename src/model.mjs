export const pictures = [
  ['alpine', '雪山晨光'],
  ['forest', '雾隐森林'],
  ['sand', '流动沙丘'],
  ['sea', '潮汐海岸'],
].map(([id, name]) => ({ id, name, src: './assets/' + id + '.webp' }))
export const uid = () => 'k' + Math.random().toString(36).slice(2, 12)
export const defaultData = {
  cols: ['目的地', '拍摄主题', '时间', '状态'],
  rows: [
    ['阿尔卑斯山', '雪线与晨光', '04 月 18 日', '开放报名'],
    ['纳米布沙漠', '沙丘光影', '06 月 12 日', '名额已满'],
    ['冰岛南岸', '海岸与潮汐', '09 月 06 日', '开放报名'],
  ],
}
export const fonts = {
  默认字体: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif',
  微软雅黑: '"Microsoft YaHei", "PingFang SC", sans-serif',
  苹方: '"PingFang SC","Microsoft YaHei",sans-serif',
  宋体: 'SimSun, "Songti SC", "Noto Serif CJK SC", serif',
  楷体: 'KaiTi, STKaiti, "Kaiti SC", cursive',
  黑体: 'SimHei, "Heiti SC", sans-serif',
  Arial: 'Arial, sans-serif',
  Georgia: 'Georgia, "Songti SC", SimSun, serif',
  等宽字体: 'Consolas, monospace',
}
export const labels = {
  nav: '导航栏',
  hero: '首屏横幅',
  text: '文本',
  button: '按钮',
  image: '图片',
  gallery: '图片画廊',
  table: '数据表格',
  form: '联系表单',
  footer: '页脚',
  line: '分割线',
  box: '容器',
}
export const sampleSource = { mode: 'local', url: '', path: '', interval: 0 }
export const fontStyle = {
  font: '继承',
  size: 20,
  weight: 400,
  color: '#191C22',
  line: 1.5,
  spacing: 0,
  align: 'left',
}
export function make(type, props = {}) {
  const config = {
    nav: {
      brand: 'RIDGE',
      showLogo: true,
      links: [
        ['首页', '#top'],
        ['作品集', '#works'],
        ['拍摄计划', '#plan'],
        ['关于我', '#about'],
      ],
      contact: '联系我',
      href: '#contact',
      bg: '#FFFFFF',
      color: '#16181B',
      height: 90,
    },
    hero: {
      src: pictures[0].src,
      slides: [pictures[2].src, pictures[3].src],
      shade: 16,
      position: 50,
      bg: '#163039',
      height: 540,
      px: 7,
      align: 'left',
      children:
        type === 'hero'
          ? [
              make('text', {
                name: '主标题',
                text: '山野之间',
                size: 72,
                weight: 700,
                color: '#FFFFFF',
                spacing: 4,
                line: 1.25,
                tag: 'h1',
              }),
              make('text', {
                name: '副标题',
                text: '用镜头记录自然的呼吸，探索山海的边界。',
                size: 21,
                spacing: 2,
                color: '#FFFFFF',
                mt: 22,
              }),
              make('button', { name: '行动按钮', mt: 38, text: '探索作品', href: '#works' }),
            ]
          : [],
    },
    text: { ...fontStyle, text: '双击编辑这段文字', tag: 'p' },
    button: {
      ...fontStyle,
      size: 17,
      weight: 600,
      spacing: 1,
      text: '了解更多',
      bg: '#FFFFFF',
      radius: 30,
      px: 32,
      py: 15,
      href: '#top',
      icon: false,
    },
    image: { src: pictures[1].src, alt: '雾隐森林', fit: 'cover', height: 340, position: 50, radius: 8 },
    gallery: {
      title: '精选作品',
      more: '查看全部',
      py: 48,
      px: 6,
      gap: 24,
      columns: 3,
      children:
        type === 'gallery'
          ? pictures
              .slice(1)
              .map((p) => make('image', { src: p.src, name: p.name, alt: p.name, height: 248, radius: 10 }))
          : [],
    },
    table: {
      title: '拍摄计划',
      data: structuredClone(defaultData),
      source: { ...sampleSource },
      stripe: true,
      head: '#F3F4F8',
      color: '#20232B',
      size: 18,
      py: 46,
      px: 6,
      radius: 10,
    },
    form: {
      title: '联系我',
      desc: '合作拍摄、作品授权或其他咨询，欢迎留言。',
      submit: '发送留言',
      bg: '#F5F6F7',
      py: 54,
      px: 6,
    },
    footer: { text: '© 2026 RIDGE Studio', bg: '#16181B', color: '#FFFFFF', size: 16, py: 36, px: 6 },
    box: {
      children:
        type === 'box' ? [make('text', { text: '区块标题', name: '标题', size: 36, weight: 700 })] : [],
      py: 44,
      px: 6,
      gap: 18,
      align: 'left',
      direction: 'column',
    },
    line: { color: '#E5E7EB', height: 1, mt: 24, mb: 24 },
  }
  return { id: uid(), type, name: labels[type], opacity: 100, ...config[type], ...props }
}
export function newPage(kind = 'portfolio') {
  const id = uid()
  if (kind === 'blank') return { id, name: '空白页', blocks: [] }
  if (kind === 'data')
    return {
      id,
      name: '活动管理',
      blocks: [
        make('nav', {
          brand: 'FIELD NOTES',
          links: [
            ['首页', '#top'],
            ['日程', '#plan'],
          ],
          contact: '参与活动',
        }),
        make('box', {
          bg: '#ECEEFF',
          py: 66,
          children: [
            make('text', {
              name: '主标题',
              tag: 'h1',
              text: '本季活动日程',
              size: 52,
              weight: 700,
              color: '#392E80',
            }),
            make('text', { text: '选择你感兴趣的目的地，留言获取行程详情。' }),
          ],
        }),
        make('table', { id: 'plan', source: { ...sampleSource, mode: 'database' }, title: '活动列表' }),
        make('form', { id: 'contact', title: '报名咨询' }),
        make('footer', { text: '© 2026 Field Notes' }),
      ],
    }
  return {
    id,
    name: '首页',
    blocks: [
      make('nav'),
      make('hero'),
      make('gallery', { id: 'works', name: '精选作品' }),
      make('table', { id: 'plan', name: '拍摄计划', source: { ...sampleSource, mode: 'database' } }),
      make('box', {
        id: 'about',
        name: '关于我',
        children: [
          make('text', { name: '标题', text: '关于我', size: 34, weight: 700 }),
          make('text', {
            text: '我是一名风光摄影师，常年在山地、荒漠和海岸之间旅行。这里收藏着旅途中的光与影。',
            line: 1.9,
          }),
        ],
      }),
      make('form', { id: 'contact' }),
      make('footer'),
    ],
  }
}
export function seed() {
  const p = newPage()
  return {
    version: 1,
    title: '摄影作品集',
    home: p.id,
    theme: { font: '微软雅黑', bg: '#FFFFFF', accent: '#191C22' },
    pages: [p],
    assets: [],
  }
}
export function flatten(blocks) {
  return blocks.flatMap((b) => [b, ...flatten(b.children || [])])
}
export function locate(blocks, id, parent = null) {
  for (const [index, b] of blocks.entries()) {
    if (b.id === id) return { block: b, parent, items: blocks, index }
    const found = b.children && locate(b.children, id, b)
    if (found) return found
  }
}
export function cloneTree(b) {
  const copy = structuredClone(b)
  for (const node of flatten([copy])) node.id = uid()
  return copy
}
export function dataValid(data) {
  return (
    data &&
    Array.isArray(data.cols) &&
    data.cols.length > 0 &&
    data.cols.length <= 40 &&
    Array.isArray(data.rows) &&
    data.rows.length <= 1000 &&
    data.cols.every((v) => typeof v === 'string') &&
    data.rows.every(
      (r) => Array.isArray(r) && r.length === data.cols.length && r.every((v) => typeof v === 'string'),
    )
  )
}
export function validate(doc) {
  const need = (ok) => {
    if (!ok) throw new Error('模板内容无效，请选择 PageKit 导出的 JSON 文件。')
  }
  need(
    doc &&
      doc.version === 1 &&
      typeof doc.title === 'string' &&
      doc.theme &&
      Array.isArray(doc.assets) &&
      Array.isArray(doc.pages) &&
      doc.pages.length &&
      doc.pages.length <= 80,
  )
  const names = new Set()
  const id = (key, ids) => {
    need(typeof key === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(key) && !ids.has(key))
    ids.add(key)
  }
  function strings(obj) {
    for (const [key, v] of Object.entries(obj)) {
      if (['children', 'data', 'source', 'slides', 'links'].includes(key)) continue
      need(['string', 'number', 'boolean'].includes(typeof v))
      if (
        [
          'color',
          'bg',
          'accent',
          'headingColor',
          'head',
          'url',
          'path',
          'href',
          'src',
          'font',
          'text',
        ].includes(key)
      )
        need(typeof v === 'string')
    }
  }
  need(['bg', 'accent', 'font'].every((k) => typeof doc.theme[k] === 'string'))
  strings(doc.theme)
  for (const a of doc.assets) {
    strings(a)
    need(typeof a.src === 'string' && typeof a.name === 'string')
  }
  for (const p of doc.pages) {
    id(p.id, names)
    need(typeof p.name === 'string')
    const ids = new Set()
    function branch(blocks, depth) {
      need(depth < 5 && Array.isArray(blocks) && blocks.length <= 250)
      for (const b of blocks) {
        need(Object.hasOwn(labels, b.type) && typeof b.name === 'string')
        id(b.id, ids)
        strings(b)
        if (b.type === 'table') {
          need(dataValid(b.data) && b.source && ['local', 'database', 'remote'].includes(b.source.mode))
          strings(b.source)
          if (b.source.mode === 'remote')
            need(typeof b.source.url === 'string' && typeof b.source.path === 'string')
        }
        if (b.type === 'gallery') need(b.children?.every((c) => c.type === 'image'))
        if (b.type === 'nav')
          need(
            Array.isArray(b.links) &&
              b.links.every(
                (v) => Array.isArray(v) && v.length === 2 && v.every((s) => typeof s === 'string'),
              ),
          )
        if (b.type === 'hero') need(Array.isArray(b.slides) && b.slides.every((v) => typeof v === 'string'))
        if (['hero', 'box', 'gallery'].includes(b.type)) need(Array.isArray(b.children))
        if (b.children) branch(b.children, depth + 1)
      }
    }
    branch(p.blocks, 0)
  }
  need(names.has(doc.home))
  return {
    version: 1,
    title: doc.title,
    pages: doc.pages,
    theme: doc.theme,
    assets: doc.assets,
    home: doc.home,
  }
}
export function parseRemote(json, path = '') {
  let records = json
  for (const key of path.trim().split('.').filter(Boolean)) records = records?.[key]
  if (dataValid(records)) return records
  if (
    !Array.isArray(records) ||
    !records.length ||
    !records.every((r) => r && typeof r === 'object' && !Array.isArray(r))
  )
    throw Error('未找到对象数组，请检查数据路径。')
  const cols = [...new Set(records.flatMap((r) => Object.keys(r)))]
  if (!cols.length || cols.length > 40 || records.length > 1000)
    throw Error('数据需在 1～40 列、1～1000 行之间。')
  return {
    cols,
    rows: records.map((r) =>
      cols.map((k) => (r[k] == null ? '' : typeof r[k] === 'object' ? JSON.stringify(r[k]) : String(r[k]))),
    ),
  }
}
