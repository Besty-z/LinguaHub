import { FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { PasswordField } from '../components/PasswordField'

const DEMO_ACCOUNTS = [
  { role: '学生', account: 'student@demo.local', password: 'demo1234' },
  { role: '教师', account: 'teacher@demo.local', password: 'demo1234' },
]

export default function LoginPage() {
  const navigate = useNavigate()
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  if (localStorage.getItem('linguahub:session')) return <Navigate to="/" replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (import.meta.env.DEV) {
      const demoAccount = DEMO_ACCOUNTS.find((item) => item.account === account.trim() && item.password === password)
      if (demoAccount) {
        localStorage.setItem('linguahub:session', JSON.stringify({ account: demoAccount.account, role: demoAccount.role }))
        navigate('/', { replace: true })
        return
      }
    }
    try {
      const result = await api.post<{ access_token: string; learner_no: string; display_name: string; email: string }>('/api/auth/login', { email: account, password })
      localStorage.setItem('linguahub:token', result.access_token)
      localStorage.setItem('linguahub:session', JSON.stringify({ account: result.email, role: '学生', learnerNo: result.learner_no, displayName: result.display_name }))
      navigate('/', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '登录失败，请重试')
    }
  }

  return <main className="min-h-screen grid place-items-center px-4 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: "linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.15)), url('/login-bg.jpg')" }}>
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white/15 backdrop-blur-xl p-8 shadow-2xl">
      <h1 className="text-2xl font-bold text-white drop-shadow">登录 LinguaHub</h1>
      <p className="mt-2 text-sm text-white/90 drop-shadow-sm">登录后继续你的英语学习计划</p>
      <label className="block mt-6 text-sm font-medium text-white/95">账号<input value={account} onChange={(e) => setAccount(e.target.value)} className="mt-2 w-full rounded-lg border border-white/30 bg-white/40 p-3 text-slate-900 placeholder-slate-500 focus:bg-white/80 focus:outline-none focus:ring-2 focus:ring-white/60" autoComplete="username" /></label>
      <PasswordField id="login-password" label="密码" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className="mt-4 text-white/95" inputClassName="border-white/30 bg-white/40 text-slate-900 placeholder-slate-500 focus:bg-white/80 focus:ring-white/60" />
      <p className="mt-2 text-right text-sm"><Link className="text-white/90 hover:text-white underline" to="/forgot-password">忘记密码？</Link></p>
      {error && <p className="mt-3 text-sm text-red-200 font-medium drop-shadow">登录失败，请重试</p>}
      <button className="mt-6 w-full rounded-lg border border-white/30 bg-white/40 py-3 font-semibold text-slate-900 hover:bg-white/60 shadow-lg backdrop-blur transition-colors">登录</button>
      {import.meta.env.DEV && <section className="mt-6 border-t border-white/25 pt-4"><p className="text-xs text-white/80 mb-2">测试账号</p><div className="flex gap-2">{DEMO_ACCOUNTS.map((item) => <button type="button" key={item.role} onClick={() => { setAccount(item.account); setPassword(item.password); setError('') }} className="rounded-md border border-white/30 bg-white/30 px-3 py-2 text-sm text-slate-900 hover:bg-white/50">{item.role}</button>)}</div></section>}
      <p className="mt-5 text-center text-sm text-white/85">还没有账号？ <Link className="text-white font-medium underline hover:text-white" to="/register">注册</Link></p>
    </form>
  </main>
}
