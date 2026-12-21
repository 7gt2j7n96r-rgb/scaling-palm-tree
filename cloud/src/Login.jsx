import { useState, useEffect, useRef } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { api, currentTicket, siteUrl, acceptLogin, publicView } from './api.js'

function Login({ onSuccess, expired }) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [show, reveal] = useState(false)
  const modal = useRef(null)
  useEffect(() => {
    if (modal.current && !modal.current.open) modal.current.showModal()
  }, [])
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const input = e.currentTarget.elements.key
    const key = input.value.trim()
    if (!key) return fail('请输入管理密钥。')
    wait(true)
    fail('')
    try {
      const result = await api('login', 'POST', { key })
      input.value = ''
      acceptLogin(result.ticket)
      onSuccess()
    } catch (e) {
      fail(e.message)
      wait(false)
    }
  }
  return (
    <dialog ref={modal} className="login-screen" onCancel={(e) => e.preventDefault()}>
      <div className="login-wrap">
        <div className="login-scenery">
          <img src="./assets/alpine.webp" alt="" />
          <span>PageKit</span>
        </div>
        <form onSubmit={submit}>
          <div className="login-brand">
            <img src="./assets/logo.svg" width="31" height="31" alt="" />
            PageKit
          </div>
          <h1>{expired ? '重新登录' : '登录网站后台'}</h1>
          <p>{expired ? '登录已过期。重新登录后继续刚才的操作。' : '管理页面、云端数据表和访客留言。'}</p>
          <label htmlFor="owner-key">管理密钥</label>
          <div className="login-secret">
            <LockKeyhole size={17} />
            <input
              autoFocus
              name="key"
              id="owner-key"
              type={show ? 'text' : 'password'}
              placeholder="粘贴你的私人管理密钥"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              title={show ? '隐藏密钥' : '显示密钥'}
              aria-label={show ? '隐藏密钥' : '显示密钥'}
              onClick={() => reveal(!show)}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? '正在验证…' : '进入编辑器'}
            <ArrowRight size={17} />
          </button>
          <a href={siteUrl()}>返回访客页</a>
        </form>
      </div>
    </dialog>
  )
}
export function Access({ children }) {
  const [ready, allow] = useState(() => publicView || !!currentTicket())
  const [expired, set] = useState(false)
  useEffect(() => {
    const reopen = () => set(true)
    window.addEventListener('pagekit-auth', reopen)
    return () => window.removeEventListener('pagekit-auth', reopen)
  }, [])
  return (
    <>
      {ready && children}
      {(!ready || expired) && (
        <Login
          expired={expired}
          onSuccess={() => {
            allow(true)
            set(false)
          }}
        />
      )}
    </>
  )
}
