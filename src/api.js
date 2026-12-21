import { defaultData, seed, parseRemote } from './model.mjs'
export const local = location.protocol === 'file:' || location.hostname.endsWith('.github.io')
export const publicView =
  location.pathname.endsWith('/site') || new URLSearchParams(location.search).has('site')
let offline
function readLocal() {
  if (!offline)
    offline = JSON.parse(localStorage.getItem('pagekit-' + location.pathname) || 'null') || {
      draft: { value: seed(), rev: 1 },
      data: { value: defaultData, rev: 1 },
      messages: [],
    }
  return offline
}
export async function api(key, method = 'GET', data) {
  if (local) {
    const l = readLocal()
    if (method === 'GET') return structuredClone(l[key] || l.draft)
    if (key === 'publish') l.site = structuredClone(l.draft)
    else if (key === 'messages') throw Error('留言功能需要启动后端服务。')
    else l[key] = { value: data.value, rev: data.rev + 1, updated: Date.now() }
    localStorage.setItem('pagekit-' + location.pathname, JSON.stringify(l))
    return l[key === 'publish' ? 'site' : key]
  }
  const resp = await fetch('./api/' + key, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
  })
  const result = await resp.json().catch(() => ({ error: '无法连接 PageKit 后端，请检查服务。' }))
  if (!resp.ok || result.error) throw Error(result.error || '请求失败 ' + resp.status)
  return result
}
export const siteUrl = () =>
  local ? location.href.split(/[?#]/)[0] + '?site=1' : new URL('./site', location.href).href
export async function requestData(source) {
  let url
  try {
    url = new URL(source.url, location.href)
  } catch {
    throw Error('请输入有效的接口地址。')
  }
  if (!source.url?.trim() || !/^https?:$/.test(url.protocol) || url.username || url.password)
    throw Error('请使用公开的 HTTP 或 HTTPS 接口。')
  const res = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(9000),
  })
  if (!res.ok) throw Error('接口返回 HTTP ' + res.status)
  return parseRemote(await res.json(), source.path)
}
export function download(name, doc) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }))
  a.download = name.replace(/[\\/:*?"<>|]/g, '-') + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
export function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|webp|jpeg|gif|avif)$/.test(file.type) || file.size > 18 * 1024 * 1024)
      return reject(Error('请选择 18 MB 以内的 JPG、PNG、WebP、AVIF 或 GIF 图片。'))
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const ratio = Math.min(1, 2160 / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio))
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/webp', 0.88))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(Error('图片读取失败'))
    }
    img.src = url
  })
}
export const validImage = (s) =>
  typeof s === 'string' &&
  /^(https?:\/\/|data:image\/(webp|png|jpg|jpeg|gif|avif);base64,|\.\/assets\/[a-z]+\.webp$)/i.test(s)
export const fontValue = (f, fonts) =>
  !f || f === '继承'
    ? 'inherit'
    : Object.hasOwn(fonts, f)
      ? fonts[f]
      : String(f).replace(/[^\w\u4e00-\u9fa5 -]/g, '')
