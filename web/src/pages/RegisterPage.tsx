import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { PasswordField } from '../components/PasswordField'

type AuthResult = { access_token: string; learner_no: string; display_name: string; email: string }

export default function RegisterPage() {
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  if (localStorage.getItem('linguahub:session')) return <Navigate to="/" replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < 8) return setError('密码至少需要 8 位')
    if (password !== confirmPassword) return setError('两次输入的密码不一致')
    setSubmitting(true)
    try {
      const result = await api.post<AuthResult>('/api/auth/register', { display_name: displayName, email, password })
      localStorage.setItem('linguahub:token', result.access_token)
      localStorage.setItem('linguahub:session', JSON.stringify({ account: result.email, role: '学生', learnerNo: result.learner_no, displayName: result.display_name }))
      navigate('/', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '注册失败，请重试')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="min-h-screen grid place-items-center px-4 bg-slate-50">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
      <h1 className="text-2xl font-bold text-slate-900">创建学习账号</h1>
      <p className="mt-2 text-sm text-slate-500">注册后即可保存个人计划与学习记录</p>
      <label className="block mt-6 text-sm font-medium">昵称<input required maxLength={64} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="mt-2 w-full rounded-lg border p-3" autoComplete="name" /></label>
      <label className="block mt-4 text-sm font-medium">邮箱<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border p-3" autoComplete="email" /></label>
      <PasswordField id="register-password" label="密码（至少 8 位）" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-4" required minLength={8} maxLength={128} />
      <PasswordField id="register-confirm-password" label="确认密码" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" className="mt-4" required minLength={8} maxLength={128} />
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
      <button disabled={submitting} className="mt-6 w-full rounded-lg bg-brand-600 py-3 font-medium text-white hover:bg-brand-700 disabled:opacity-60">{submitting ? '正在创建账号…' : '注册并开始学习'}</button>
      <p className="mt-5 text-center text-sm text-slate-600">已有账号？ <Link className="text-brand-700 font-medium" to="/login">返回登录</Link></p>
    </form>
  </main>
}
