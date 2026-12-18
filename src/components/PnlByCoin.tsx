import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { PositionWithPrice } from '../lib/pnl'
import { pkr, usd } from '../lib/format'
import { CoinIcon } from './CoinIcon'

type Mode = 'total' | 'unrealized' | 'realized'
const LABEL: Record<Mode, string> = { total: 'Total', unrealized: 'Unrealized', realized: 'Realized' }

const valueOf = (p: PositionWithPrice, m: Mode) => (m === 'total' ? p.unrealized + p.realized : m === 'unrealized' ? p.unrealized : p.realized)

/**
 * Diverging bar chart: one row per coin, profit grows right of the zero line (green),
 * loss grows left (light red). Direction and the signed label carry the meaning, not color alone.
 */
export function PnlByCoin({ positions, rate }: { positions: PositionWithPrice[]; rate: number | null }) {
  const [mode, setMode] = useState<Mode>('total')
  const [hover, setHover] = useState<string | null>(null)
  const rows = positions
    .map((p) => ({ p, v: valueOf(p, mode) }))
    .filter(({ p }) => mode !== 'unrealized' || p.quantity > 0)
    .sort((a, b) => b.v - a.v)
  const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.v)))
  const hasNeg = rows.some((r) => r.v < 0)
  const hasPos = rows.some((r) => r.v > 0)
  // zero line position: centered when both signs exist, otherwise at the edge
  const zero = hasNeg && hasPos ? 50 : hasNeg ? 100 : 0
  const scale = hasNeg && hasPos ? 50 : 100

  return (
    <section className="card mb-6 p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted">P&amp;L by coin</h2>
        <div className="flex rounded-full bg-white/5 p-0.5 text-xs">
          {(Object.keys(LABEL) as Mode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-full px-2.5 py-1 font-medium transition ${mode === m ? 'bg-white/10 text-ink' : 'text-muted hover:text-ink'}`}
            >
              {LABEL[m]}
            </button>
          ))}
        </div>
      </div>

      {!rows.length ? (
        <p className="py-4 text-center text-sm text-muted">Nothing to show yet.</p>
      ) : (
        <ul className="space-y-1">
          {rows.map(({ p, v }) => {
            const w = (Math.abs(v) / max) * scale
            const left = v >= 0 ? zero : zero - w
            const active = hover === p.symbol
            return (
              <li key={p.symbol} className="relative">
                <Link
                  to={`/coin/${p.symbol}`}
                  onMouseEnter={() => setHover(p.symbol)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(p.symbol)}
                  onBlur={() => setHover(null)}
                  className={`grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 rounded-xl px-1.5 py-1.5 transition ${active ? 'bg-white/[0.04]' : ''}`}
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <CoinIcon symbol={p.symbol} size={20} />
                    {p.symbol}
                  </span>
                  <span className="relative h-5">
                    <span className="absolute inset-y-0 w-px bg-white/15" style={{ left: `${zero}%` }} />
                    {v !== 0 && (
                      <span
                        className={`absolute inset-y-1 ${v > 0 ? 'rounded-r bg-up' : 'rounded-l bg-down/70'} ${active ? 'opacity-100' : 'opacity-85'}`}
                        style={{ left: `${left}%`, width: `max(${w}%, 2px)` }}
                      />
                    )}
                  </span>
                  <span className="w-28 text-right text-sm tabular-nums text-ink">{usd(v, { sign: true }).replace(' USDT', '')}</span>
                </Link>
                {active && (
                  <div className="pointer-events-none absolute right-0 top-full z-10 mt-1 w-60 rounded-xl border border-line bg-panel/95 p-3 text-xs shadow-xl backdrop-blur">
                    <div className="mb-1.5 font-semibold text-ink">{p.symbol}</div>
                    <Row k="Unrealized" v={p.unrealized} rate={rate} />
                    <Row k="Realized" v={p.realized} rate={rate} />
                    <div className="my-1.5 h-px bg-line" />
                    <Row k="Total" v={p.unrealized + p.realized} rate={rate} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-muted">
        Values in USDT{mode === 'unrealized' ? ' · open positions only' : ''}. Hover or tap a coin for details.
      </p>
    </section>
  )
}

function Row({ k, v, rate }: { k: string; v: number; rate: number | null }) {
  return (
    <div className="flex justify-between gap-3 py-0.5 tabular-nums">
      <span className="text-muted">{k}</span>
      <span className="text-right text-ink">
        {usd(v, { sign: true })}
        {rate && <span className="block text-muted">{pkr(v, rate, { sign: true })}</span>}
      </span>
    </div>
  )
}
