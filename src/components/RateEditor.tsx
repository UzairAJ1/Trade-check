import { useState, type FormEvent } from 'react'
import type { PkrState } from '../hooks/usePkr'

/** "1 USDT = 290.00 PKR" line that turns into an editor when tapped. */
export function RateEditor({ fx, className = '' }: { fx: PkrState; className?: string }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function open() {
    setValue(fx.rate ? String(+fx.rate.toFixed(2)) : '')
    setErr(null)
    setEditing(true)
  }

  async function run(rate: number | null) {
    setBusy(true)
    setErr(null)
    try {
      await fx.setManualRate(rate)
      setEditing(false)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const n = Number(value)
    if (n > 0) run(n)
  }

  if (!editing) {
    return (
      <button onClick={open} className={`inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-ink ${className}`}>
        {fx.rate ? `1 USDT = ${fx.rate.toFixed(2)} PKR` : 'Set USDT → PKR rate'}
        <span className="rounded bg-white/5 px-1.5 py-0.5">{fx.manual ? 'your rate' : 'market'}</span>
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>
    )
  }

  return (
    <form onSubmit={submit} className={`mx-auto max-w-xs text-left ${className}`}>
      <label className="mb-1 block text-xs text-muted">PKR per 1 USDT</label>
      <div className="flex gap-2">
        <input className="field py-2 tabular-nums" inputMode="decimal" autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
        <button disabled={busy || !(Number(value) > 0)} className="btn-grad shrink-0 rounded-full px-4 text-sm font-semibold disabled:opacity-40">
          Save
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted">
        {fx.manual && fx.marketRate ? (
          <button type="button" disabled={busy} onClick={() => run(null)} className="hover:text-ink">
            Use market rate ({fx.marketRate.toFixed(2)})
          </button>
        ) : (
          <span>{fx.marketRate ? `Market: ${fx.marketRate.toFixed(2)}` : ''}</span>
        )}
        <button type="button" onClick={() => setEditing(false)} className="hover:text-ink">
          Cancel
        </button>
      </div>
      {err && <p className="mt-1 text-xs text-down">{err}</p>}
    </form>
  )
}
