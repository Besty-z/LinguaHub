import { FormEvent, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { PasswordField } from '../components/PasswordField'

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

  return <main className="min-h-screen grid place-items-center px-4 bg-slate-50">
    <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
      <h1 className="text-2xl font-bold text-slate-900">找回密码</h1>
      <p className="mt-2 text-sm text-slate-500">申请一次性重置链接，链接 30 分钟内有效</p>
      {!resetDone && <form onSubmit={requestReset} className="mt-6">
        <label className="block text-sm font-medium">注册邮箱<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border p-3" autoComplete="email" /></label>
        <button disabled={submitting} className="mt-4 w-full rounded-lg border py-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">{submitting ? '正在发送…' : '发送重置链接'}</button>
      </form>}
      {message && <p role="status" className="mt-4 text-sm text-green-700">{message}</p>}
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      {token && !resetDone && <form onSubmit={confirmReset} className="mt-6 border-t pt-5">
        <PasswordField id="reset-password" label="新密码（至少 8 位）" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-4" required minLength={8} maxLength={128} />
        <PasswordField id="reset-confirm-password" label="确认新密码" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" className="mt-4" required minLength={8} maxLength={128} />
        <button disabled={submitting} className="mt-4 w-full rounded-lg bg-brand-600 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">重置密码</button>
      </form>}
      <p className="mt-6 text-center text-sm"><Link className="text-brand-700" to="/login">返回登录</Link></p>
    </section>
  </main>
}
