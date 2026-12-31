import { useMemo, useState, type FormEvent } from 'react'
import type { Investment } from '../hooks/useInvestments'
import { pkr, toLocalInput, usd } from '../lib/format'
import { realizedPerSell, sortTrades, type Trade } from '../lib/pnl'

interface Bar {
  id: string
  value: number // USDT
  title: string
  pkrValue?: number | null // exact rupees if known
}

const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

interface Props {
  trades: Trade[]
  investments: Investment[]
  rate: number | null
  error: string | null
  onAdd: (i: { amount: number; amount_pkr: number | null; note: string | null; executed_at: string }) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

/** Two bar charts: realized P&L of every sell, and the money you have put into the account. */
export function TradeBars({ trades, investments, rate, error, onAdd, onDelete }: Props) {
  const pnl = useMemo(() => {
    const per = realizedPerSell(trades)
    return sortTrades(trades)
      .filter((t) => t.side === 'sell' && per.has(t.id))
      .map<Bar>((t) => ({ id: t.id, value: per.get(t.id)!, title: `${t.symbol} · ${short(t.executed_at)}` }))
  }, [trades])
  const invested = useMemo(
    () => investments.map<Bar>((i) => ({ id: i.id, value: i.amount, pkrValue: i.amount_pkr, title: `${short(i.executed_at)}${i.note ? ` · ${i.note}` : ''}` })),
    [investments],
  )

  return (
    <>
      <BarChart heading="Realized P&L per sell" bars={pnl} rate={rate} signed empty="No closed trades yet." />
      <BarChart
        heading="Total invested"
        bars={invested}
        rate={rate}
        empty="Add the money you put in to track it here."
        onDelete={onDelete}
        footer={<InvestForm rate={rate} error={error} onAdd={onAdd} />}
      />
    </>
  )
}

function BarChart({
  heading, bars, rate, signed, empty, footer, onDelete,
}: {
  heading: string
  bars: Bar[]
  rate: number | null
  signed?: boolean
  empty: string
  footer?: React.ReactNode
  onDelete?: (id: string) => Promise<void>
}) {
  const [sel, setSel] = useState<string | null>(null)
  const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)))
  const hasNeg = bars.some((b) => b.value < 0)
  const hasPos = bars.some((b) => b.value >= 0)
  const split = hasNeg && hasPos ? 50 : hasNeg ? 0 : 100 // zero line position, % down from the top
  const shown = bars.find((b) => b.id === sel) ?? bars[bars.length - 1]
  const total = bars.reduce((s, b) => s + b.value, 0)
  const pkrOf = (b: Bar) => (b.pkrValue != null ? `Rs ${Math.round(b.pkrValue).toLocaleString('en-US')}` : rate != null ? pkr(b.value, rate, { sign: signed }) : null)

  return (
    <section className="card mb-6 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted">{heading}</h2>
        {bars.length > 0 && (
          <span className={`text-right text-xs tabular-nums ${signed ? (total > 0 ? 'text-up' : total < 0 ? 'text-down' : 'text-muted') : 'text-muted'}`}>
            Total {usd(total, { sign: signed })}
            {!signed && rate != null && <span className="block">{pkr(total, rate)}</span>}
          </span>
        )}
      </div>
      {!bars.length ? (
        <p className="py-3 text-center text-sm text-muted">{empty}</p>
      ) : (
        <>
          <div className="overflow-x-auto pb-1">
            <div className="relative flex h-32 w-max items-stretch gap-1.5">
              <span className="pointer-events-none absolute inset-x-0 h-px bg-white/15" style={{ top: `${split}%` }} />
              {bars.map((b) => {
                const h = (Math.abs(b.value) / max) * (split === 50 ? 50 : 100)
                const up = b.value >= 0
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSel(b.id)}
                    onMouseEnter={() => setSel(b.id)}
                    aria-label={`${b.title}: ${usd(b.value, { sign: signed })}`}
                    className="relative w-3.5 shrink-0"
                  >
                    <span
                      className={`absolute inset-x-0 rounded-sm transition ${!signed ? 'bg-cyan' : up ? 'bg-up' : 'bg-down/70'} ${shown?.id === b.id ? 'opacity-100' : 'opacity-70'}`}
                      style={up ? { bottom: `${100 - split}%`, height: `max(${h}%, 2px)` } : { top: `${split}%`, height: `max(${h}%, 2px)` }}
                    />
                  </button>
                )
              })}
            </div>
          </div>
          {shown && (
            <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-muted">{shown.title}</span>
              <span className={`shrink-0 text-right tabular-nums ${signed ? (shown.value >= 0 ? 'text-up' : 'text-down') : 'text-ink'}`}>
                {usd(shown.value, { sign: signed })}
                {pkrOf(shown) && <span className="block text-xs text-muted">{pkrOf(shown)}</span>}
                {onDelete && (
                  <button
                    type="button"
                    className="text-xs text-down"
                    onClick={() => confirm('Delete this investment?') && onDelete(shown.id).then(() => setSel(null)).catch((e) => alert((e as Error).message))}
                  >
                    Delete
                  </button>
                )}
              </span>
            </div>
          )}
        </>
      )}
      {footer}
    </section>
  )
}

function InvestForm({ rate, error, onAdd }: { rate: number | null; error: string | null; onAdd: Props['onAdd'] }) {
  const [open, setOpen] = useState(false)
  const [cur, setCur] = useState<'PKR' | 'USDT'>(rate ? 'PKR' : 'USDT')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [when, setWhen] = useState(() => toLocalInput(new Date().toISOString()))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const a = +amount
  const usdt = cur === 'PKR' ? (rate ? a / rate : 0) : a
  const valid = a > 0 && usdt > 0 && !!when

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setErr(null)
    try {
      await onAdd({ amount: usdt, amount_pkr: cur === 'PKR' ? a : null, note: note.trim() || null, executed_at: new Date(when).toISOString() })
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
    <div className="mt-3 border-t border-line pt-3">
      {error && <p className="mb-2 text-xs text-down">{error}</p>}
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-cyan">
          + Add investment
        </button>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <input className="field tabular-nums" inputMode="decimal" placeholder={`Amount invested (${cur})`} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus required />
            <div className="flex rounded-full bg-white/5 p-0.5 text-xs">
              {(['PKR', 'USDT'] as const).map((c) => (
                <button key={c} type="button" disabled={c === 'PKR' && !rate} onClick={() => setCur(c)} className={`rounded-full px-3 font-medium ${cur === c ? 'bg-white/10 text-ink' : 'text-muted'}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input className="field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
            <input className="field" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {cur === 'PKR' && rate && a > 0 && <p className="text-xs text-muted">≈ {usd(usdt)} at {rate} PKR per USDT</p>}
          {err && <p className="text-sm text-down">{err}</p>}
          <div className="flex items-center gap-3">
            <button disabled={!valid || busy} className="btn-grad flex-1 rounded-full py-2.5 text-sm font-semibold disabled:opacity-40">
              {busy ? 'Saving…' : 'Save investment'}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted">Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}
