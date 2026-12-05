import { useState, type FormEvent } from 'react'
import { allowSignup, isConfigured, supabase } from '../lib/supabase'

export function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'err' | 'ok'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    const { data, error } =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
    setBusy(false)
    if (error) setMsg({ kind: 'err', text: error.message })
    else if (mode === 'up' && !data.session) setMsg({ kind: 'ok', text: 'Check your email to confirm your account, then sign in.' })
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-10 text-center">
        <img src="/icon.svg" alt="" className="mx-auto mb-5 h-16 w-16" />
        <h1 className="text-3xl font-semibold tracking-tight">
          Trade <span className="grad-text">Check</span>
        </h1>
        <p className="mt-2 text-sm text-muted">Track your crypto trades and P&amp;L in USDT</p>
      </div>

      {!isConfigured && (
        <div className="card mb-4 border-down/40 p-4 text-sm text-down">
          Supabase isn't configured. Copy <code>.env.example</code> to <code>.env</code> and add your project URL and anon key.
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        <input className="field" type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          className="field"
          type="password"
          placeholder="Password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {msg && <p className={`text-sm ${msg.kind === 'err' ? 'text-down' : 'text-up'}`}>{msg.text}</p>}
        <button disabled={busy || !isConfigured} className="btn-grad w-full rounded-full py-3.5 font-semibold transition active:scale-[0.98] disabled:opacity-50">
          {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {allowSignup && (
        <button onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(null) }} className="mt-6 text-sm text-muted hover:text-ink">
          {mode === 'in' ? "Don't have an account? Create one" : 'Already have an account? Sign in'}
        </button>
      )}
    </div>
  )
}
