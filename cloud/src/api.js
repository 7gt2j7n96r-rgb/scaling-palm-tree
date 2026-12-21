import { parseRemote, validate, dataValid } from './model.mjs'
import { endpoint, publicKey } from './config.mjs'
export const local = false
export const publicView = !new URLSearchParams(location.search).has('admin')
const storageName = 'pagekit:scaling-palm-tree:ticket'
let ticket = ''
if (!publicView) {
  try {
    ticket = sessionStorage.getItem(storageName) || ''
  } catch {}
}
export const currentTicket = () => ticket
let waiting, resume
export function acceptLogin(next) {
  ticket = next || ''
  try {
    if (ticket) sessionStorage.setItem(storageName, ticket)
    else sessionStorage.removeItem(storageName)
  } catch {}
  if (ticket && resume) {
    const go = resume
    resume = waiting = null
    go()
  }
}
export async function logout() {
  try {
    await api('logout', 'POST', {})
  } catch {
  } finally {
    acceptLogin('')
    location.replace(siteUrl())
  }
}
export async function api(key, method = 'GET', data) {
  const op = key === 'messages' && method === 'POST' ? 'send' : method === 'PUT' ? 'save_' + key : key
  if (op === 'save_draft') validate(data.value)
  if (op === 'save_table' && !dataValid(data.value)) throw Error('请检查表格。')
  const anonymous = ['site', 'revision', 'data', 'send', 'login'].includes(op)
  const sent = anonymous ? '' : ticket
  let resp
  try {
    resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: publicKey },
      body: JSON.stringify({ op, payload: data || {}, ticket: sent }),
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: AbortSignal.timeout(30000),
    })
  } catch {
    throw Error('暂时连不上云端数据库，请检查网络并重试。')
  }
  if (!resp.ok)
    throw Error(
      resp.status === 413
        ? '内容太大，请压缩图片。'
        : '云服务暂时不可用（' + resp.status + '），请稍后重试。',
    )
  const result = await resp.json()
  if (result?.code === 401 && !anonymous && op !== 'logout' && !publicView) {
    if (sent === ticket) {
      acceptLogin('')
      if (!waiting) {
        waiting = new Promise((resolve) => {
          resume = resolve
        })
        window.dispatchEvent(new Event('pagekit-auth'))
      }
      await waiting
    } else if (waiting) await waiting
    return api(key, method, data)
  }
  if (result?.error) throw Error(result.error)
  return result
}
export const siteUrl = () => location.origin + location.pathname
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
