import { useMemo, useState } from 'react'
import { pkr, usd } from '../lib/format'
import { realizedPerSell, sortTrades, type Trade } from '../lib/pnl'

interface Bar {
  id: string
  value: number
  title: string // e.g. "ETH · 12 Mar"
}

const short = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** Two bar charts: realized P&L of every sell, and the money put in with every buy (oldest to newest). */
export function TradeBars({ trades, rate }: { trades: Trade[]; rate: number | null }) {
  const { pnl, invested } = useMemo(() => {
    const per = realizedPerSell(trades)
    const sorted = sortTrades(trades)
    return {
      pnl: sorted.filter((t) => t.side === 'sell' && per.has(t.id)).map<Bar>((t) => ({ id: t.id, value: per.get(t.id)!, title: `${t.symbol} · ${short(t.executed_at)}` })),
      invested: sorted.filter((t) => t.side === 'buy').map<Bar>((t) => ({ id: t.id, value: t.quantity * t.price + t.fee, title: `${t.symbol} · ${short(t.executed_at)}` })),
    }
  }, [trades])

  if (!pnl.length && !invested.length) return null
  return (
    <>
      <BarChart heading="Realized P&L per sell" bars={pnl} rate={rate} signed empty="No closed trades yet." />
      <BarChart heading="Invested per buy" bars={invested} rate={rate} empty="No buys yet." />
    </>
  )
}

function BarChart({ heading, bars, rate, signed, empty }: { heading: string; bars: Bar[]; rate: number | null; signed?: boolean; empty: string }) {
  const [sel, setSel] = useState<string | null>(null)
  const max = Math.max(1e-9, ...bars.map((b) => Math.abs(b.value)))
  const hasNeg = bars.some((b) => b.value < 0)
  const hasPos = bars.some((b) => b.value >= 0)
  const split = hasNeg && hasPos ? 50 : hasNeg ? 0 : 100 // zero line position, % down from the top
  const shown = bars.find((b) => b.id === sel) ?? bars[bars.length - 1]
  const total = bars.reduce((s, b) => s + b.value, 0)

  return (
    <section className="card mb-6 p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted">{heading}</h2>
        {bars.length > 0 && (
          <span className={`text-xs tabular-nums ${signed ? (total > 0 ? 'text-up' : total < 0 ? 'text-down' : 'text-muted') : 'text-muted'}`}>
            Total {usd(total, { sign: signed })}
          </span>
        )}
      </div>
      {!bars.length ? (
        <p className="py-4 text-center text-sm text-muted">{empty}</p>
      ) : (
        <>
          <div className="overflow-x-auto pb-1">
            <div className="relative flex h-32 items-stretch gap-1.5" style={{ minWidth: Math.min(bars.length * 22, 2000) }}>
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
                    className="relative min-w-[14px] flex-1"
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
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted">{shown.title}</span>
              <span className={`text-right tabular-nums ${signed ? (shown.value >= 0 ? 'text-up' : 'text-down') : 'text-ink'}`}>
                {usd(shown.value, { sign: signed })}
                {rate != null && <span className="block text-xs text-muted">{pkr(shown.value, rate, { sign: signed })}</span>}
              </span>
            </div>
          )}
        </>
      )}
    </section>
  )
}
