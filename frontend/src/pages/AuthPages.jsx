import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import useAuthStore from '../store/authStore'
import PublicHeader from '../components/layout/PublicHeader'
import { Button, Field } from '../components/ui'
import { errorMessage } from '../utils/format'

/** Runs a sign-in request; the router redirects once the store has a token. */
const useSubmit = (action) => {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (...args) => {
    setBusy(true)
    setError('')
    try {
      await action(...args)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }
  return { error, setError, busy, submit }
}

function AuthShell({ title, error, children, footer }) {
  return (
    <>
      <PublicHeader />
      <main className="shell py-10">
        <div className="panel mx-auto max-w-md">
          <h1 className="page-title mb-4">{title}</h1>
          {error && <p className="notice error mb-4" role="alert">{error}</p>}
          {children}
          <p className="rule mt-6 pt-4">{footer}</p>
        </div>
      </main>
    </>
  )
}

export function LoginPage() {
  const login = useAuthStore((s) => s.login)
  const { state } = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const { error, busy, submit } = useSubmit(login)
  return (
    <AuthShell title="Sign in" error={error} footer={<>New here? <Link className="link" to="/register" state={state}>Create an account</Link></>}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(form.email, form.password) }}>
        <Field label="Email"><input type="email" className="input" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Password"><input type="password" className="input" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Button type="submit" variant="primary" busy={busy}>Sign in</Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const register = useAuthStore((s) => s.register)
  const { state } = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const { error, setError, busy, submit } = useSubmit(register)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const onSubmit = (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) setError('The two passwords do not match.')
    else submit(form.name, form.email, form.password)
  }
  return (
    <AuthShell title="Create account" error={error} footer={<>Already registered? <Link className="link" to="/login" state={state}>Sign in</Link></>}>
      <form className="grid gap-4" onSubmit={onSubmit}>
        <Field label="Name"><input className="input" autoComplete="name" maxLength={100} required value={form.name} onChange={set('name')} /></Field>
        <Field label="Email"><input type="email" className="input" autoComplete="email" required value={form.email} onChange={set('email')} /></Field>
        <Field label="Password" hint="At least 6 characters"><input type="password" className="input" autoComplete="new-password" minLength={6} maxLength={72} required value={form.password} onChange={set('password')} /></Field>
        <Field label="Repeat password"><input type="password" className="input" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} /></Field>
        <Button type="submit" variant="primary" busy={busy}>Create account</Button>
      </form>
    </AuthShell>
  )
}
