import { useState, type FormEvent } from 'react'
import type { Withdrawal } from '../hooks/useWithdrawals'
import { date, pkr, toLocalInput, usd } from '../lib/format'

interface Props {
  cash: number
  withdrawn: number
  withdrawals: Withdrawal[]
  rate: number | null
  error: string | null
  onAdd: (w: { amount: number; note: string | null; executed_at: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function CashCard({ cash, withdrawn, withdrawals, rate, error, onAdd, onDelete }: Props) {
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [when, setWhen] = useState(() => toLocalInput(new Date().toISOString()))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const a = +amount
  const valid = a > 0 && !!when

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    if (a > cash + 1e-9) {
      setErr(`You only have ${usd(cash)} cash. Sell a coin first to free up more.`)
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await onAdd({ amount: a, note: note.trim() || null, executed_at: new Date(when).toISOString() })
      setAmount('')
      setNote('')
      setOpen(false)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card mb-6 p-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium uppercase tracking-wider text-muted">Cash &amp; withdrawals</div>
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-sm font-medium text-cyan">
          {open ? 'Cancel' : 'Withdraw'}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs text-muted">Cash available</div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums">{usd(cash)}</div>
          {rate != null && <div className="text-sm text-muted tabular-nums">{pkr(cash, rate)}</div>}
        </div>
        <div>
          <div className="text-xs text-muted">Total withdrawn</div>
          <div className="mt-0.5 text-lg font-semibold tabular-nums">{usd(withdrawn)}</div>
          {rate != null && <div className="text-sm text-muted tabular-nums">{pkr(withdrawn, rate)}</div>}
        </div>
      </div>

      {error && <p className="mt-3 text-xs text-down">{error}</p>}

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="grid grid-cols-2 gap-3">
            <input className="field tabular-nums" inputMode="decimal" placeholder="Amount (USDT)" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            <input className="field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </div>
          <input className="field" placeholder="Note (optional, e.g. to bank)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center justify-between text-xs text-muted">
            <button type="button" className="text-cyan" onClick={() => setAmount(String(Math.max(0, cash)))}>
              Withdraw all cash
            </button>
          </div>
          {err && <p className="text-sm text-down">{err}</p>}
          <button disabled={!valid || busy} className="btn-grad w-full rounded-full py-3 font-semibold disabled:opacity-40">
            {busy ? 'Saving…' : 'Record withdrawal'}
          </button>
        </form>
      )}

      {withdrawals.length > 0 && (
        <ul className="mt-4 border-t border-line">
          {withdrawals.map((w) => (
            <li key={w.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
              <div className="min-w-0 flex-1">
                <div className="text-sm tabular-nums">− {usd(w.amount)}</div>
                <div className="truncate text-xs text-muted">
                  {date(w.executed_at)}
                  {w.note && ` · ${w.note}`}
                </div>
              </div>
              <button
                type="button"
                className="text-xs text-down"
                onClick={() => confirm('Delete this withdrawal?') && onDelete(w.id).catch((e) => alert((e as Error).message))}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
