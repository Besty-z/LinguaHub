import { FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { PasswordField } from '../components/PasswordField'

const AUTH_INPUT = "border-white/30 bg-white/40 text-slate-900 placeholder-slate-500 focus:bg-white/80 focus:outline-none focus:ring-2 focus:ring-white/60"
const AUTH_LABEL = "block text-sm font-medium text-white/95"
const AUTH_BUTTON = "w-full rounded-lg border border-white/30 bg-white/40 py-3 font-semibold text-slate-900 hover:bg-white/60 shadow-lg backdrop-blur transition-colors disabled:opacity-50"

export default function ForgotPasswordPage() {
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [token, setToken] = useState(searchParams.get('token') ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetDone, setResetDone] = useState(false)

  async function requestReset(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      const result = await api.post<{ message: string; debug_token?: string }>('/api/auth/password-reset/request', { email })
      setMessage(result.message)
      if (result.debug_token) setToken(result.debug_token)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '暂时无法申请密码重置')
    } finally {
      setSubmitting(false)
    }
  }

  async function confirmReset(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < 8) return setError('新密码至少需要 8 位')
    if (password !== confirmPassword) return setError('两次输入的密码不一致')
    setSubmitting(true)
    try {
      const result = await api.post<{ message: string }>('/api/auth/password-reset/confirm', { token, new_password: password })
      setMessage(result.message)
      setResetDone(true)
      setToken('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '重置失败，请重新申请')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="min-h-screen grid place-items-center px-4 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.15)), url('/login-bg.jpg')" }}>
    <section className="w-full max-w-md rounded-2xl bg-white/15 backdrop-blur-xl p-8 shadow-2xl">
      <h1 className="text-2xl font-bold text-white drop-shadow">找回密码</h1>
      <p className="mt-2 text-sm text-white/90 drop-shadow-sm">申请一次性重置链接，链接 30 分钟内有效</p>
      {!resetDone && <form onSubmit={requestReset} className="mt-6">
        <label className={AUTH_LABEL}>注册邮箱<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={`mt-2 w-full rounded-lg border p-3 ${AUTH_INPUT}`} autoComplete="email" /></label>
        <button disabled={submitting} className={`mt-4 ${AUTH_BUTTON}`}>{submitting ? '正在发送…' : '发送重置链接'}</button>
      </form>}
      {message && <p role="status" className="mt-4 text-sm text-green-200 font-medium drop-shadow">{message}</p>}
      {error && <p role="alert" className="mt-4 text-sm text-red-200 font-medium drop-shadow">{error}</p>}
      {token && !resetDone && <form onSubmit={confirmReset} className="mt-6 border-t border-white/25 pt-5">
        <PasswordField id="reset-password" label="新密码（至少 8 位）" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-4 text-white/95" inputClassName={AUTH_INPUT} required minLength={8} maxLength={128} />
        <PasswordField id="reset-confirm-password" label="确认新密码" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" className="mt-4 text-white/95" inputClassName={AUTH_INPUT} required minLength={8} maxLength={128} />
        <button disabled={submitting} className={`mt-4 ${AUTH_BUTTON}`}>{submitting ? '正在重置…' : '重置密码'}</button>
      </form>}
      <p className="mt-6 text-center text-sm"><Link className="text-white/90 font-medium underline hover:text-white" to="/login">返回登录</Link></p>
    </section>
  </main>
}
