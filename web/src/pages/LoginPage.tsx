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

  return <main className="min-h-screen grid place-items-center px-4 bg-slate-50">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm border border-slate-200">
      <h1 className="text-2xl font-bold text-slate-900">登录 LinguaHub</h1>
      <p className="mt-2 text-sm text-slate-500">登录后继续你的英语学习计划</p>
      <label className="block mt-6 text-sm font-medium">账号<input value={account} onChange={(e) => setAccount(e.target.value)} className="mt-2 w-full rounded-lg border p-3" autoComplete="username" /></label>
      <PasswordField id="login-password" label="密码" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className="mt-4" />
      <p className="mt-2 text-right text-sm"><Link className="text-brand-700" to="/forgot-password">忘记密码？</Link></p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <button className="mt-6 w-full rounded-lg bg-brand-600 py-3 font-medium text-white hover:bg-brand-700">登录</button>
      {import.meta.env.DEV && <section className="mt-6 border-t pt-4"><p className="text-xs text-slate-500 mb-2">测试账号</p><div className="flex gap-2">{DEMO_ACCOUNTS.map((item) => <button type="button" key={item.role} onClick={() => { setAccount(item.account); setPassword(item.password); setError('') }} className="rounded-md border px-3 py-2 text-sm hover:bg-slate-50">{item.role}</button>)}</div></section>}
      <p className="mt-5 text-center text-sm text-slate-600">还没有账号？ <Link className="text-brand-700 font-medium" to="/register">注册</Link></p>
    </form>
  </main>
}
