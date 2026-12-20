import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { PasswordField } from '../components/PasswordField'

type AuthResult = { access_token: string; learner_no: string; display_name: string; email: string }

const AUTH_INPUT = "border-white/30 bg-white/40 text-slate-900 placeholder-slate-500 focus:bg-white/80 focus:outline-none focus:ring-2 focus:ring-white/60"
const AUTH_LABEL = "block text-sm font-medium text-white/95"
const AUTH_BUTTON = "mt-6 w-full rounded-lg border border-white/30 bg-white/40 py-3 font-semibold text-slate-900 hover:bg-white/60 shadow-lg backdrop-blur transition-colors disabled:opacity-50"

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

  return <main className="min-h-screen grid place-items-center px-4 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.15)), url('/login-bg.jpg')" }}>
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white/15 backdrop-blur-xl p-8 shadow-2xl">
      <h1 className="text-2xl font-bold text-white drop-shadow">创建学习账号</h1>
      <p className="mt-2 text-sm text-white/90 drop-shadow-sm">注册后即可保存个人计划与学习记录</p>
      <label className={`${AUTH_LABEL} mt-6`}>昵称<input required maxLength={64} value={displayName} onChange={(event) => setDisplayName(event.target.value)} className={`mt-2 w-full rounded-lg border p-3 ${AUTH_INPUT}`} autoComplete="name" /></label>
      <label className={`${AUTH_LABEL} mt-4`}>邮箱<input required type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={`mt-2 w-full rounded-lg border p-3 ${AUTH_INPUT}`} autoComplete="email" /></label>
      <PasswordField id="register-password" label="密码（至少 8 位）" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className="mt-4 text-white/95" inputClassName={AUTH_INPUT} required minLength={8} maxLength={128} />
      <PasswordField id="register-confirm-password" label="确认密码" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" className="mt-4 text-white/95" inputClassName={AUTH_INPUT} required minLength={8} maxLength={128} />
      {error && <p role="alert" className="mt-3 text-sm text-red-200 font-medium drop-shadow">{error}</p>}
      <button disabled={submitting} className={AUTH_BUTTON}>{submitting ? '正在创建账号…' : '注册并开始学习'}</button>
      <p className="mt-5 text-center text-sm text-white/85">已有账号？ <Link className="text-white font-medium underline hover:text-white" to="/login">返回登录</Link></p>
    </form>
  </main>
}
