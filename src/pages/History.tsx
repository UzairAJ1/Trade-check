import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CoinIcon } from '../components/CoinIcon'
import { PageHeader } from '../components/Layout'
import { useData } from '../hooks/useData'
import { date, pnlClass, price, qty, usd } from '../lib/format'
import { realizedPerSell, type Trade } from '../lib/pnl'

function toCsv(trades: Trade[], realized: Map<string, number>): string {
  const head = ['date', 'symbol', 'side', 'quantity', 'price_usdt', 'fee_usdt', 'total_usdt', 'realized_pnl_usdt', 'wallet', 'notes']
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = trades.map((t) => [t.executed_at, t.symbol, t.side, t.quantity, t.price, t.fee, t.quantity * t.price, realized.get(t.id) ?? '', t.wallet, t.notes])
  return [head, ...rows].map((r) => r.map(esc).join(',')).join('\n')
}

export function History() {
  const { trades } = useData()
  const [filter, setFilter] = useState('ALL')
  const realized = useMemo(() => realizedPerSell(trades), [trades])
  const symbols = useMemo(() => [...new Set(trades.map((t) => t.symbol))].sort(), [trades])
  const shown = useMemo(() => [...trades].filter((t) => filter === 'ALL' || t.symbol === filter).reverse(), [trades, filter])

  function exportCsv() {
    const blob = new Blob([toCsv(trades, realized)], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `trades-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <PageHeader
        title="History"
        right={
          trades.length > 0 && (
            <button onClick={exportCsv} className="rounded-full border border-line px-4 py-1.5 text-sm text-muted hover:text-ink">
              Export CSV
            </button>
          )
        }
      />
      {symbols.length > 1 && (
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {['ALL', ...symbols].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ${filter === s ? 'btn-grad' : 'bg-white/5 text-muted'}`}
            >
              {s === 'ALL' ? 'All' : s}
            </button>
          ))}
        </div>
      )}
      <section className="card overflow-hidden">
        {!shown.length && <div className="p-10 text-center text-sm text-muted">No trades yet.</div>}
        <ul>
          {shown.map((t, i) => (
            <li key={t.id}>
              <Link to={`/trade/${t.id}`} className={`flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.03] ${i ? 'border-t border-line' : ''}`}>
                <div className="relative">
                  <CoinIcon symbol={t.symbol} size={38} />
                  <span
                    className={`absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full text-[9px] font-bold text-bg ${t.side === 'buy' ? 'bg-up' : 'bg-down'}`}
                  >
                    {t.side === 'buy' ? 'B' : 'S'}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {t.side === 'buy' ? 'Bought' : 'Sold'} {t.symbol}
                  </div>
                  <div className="truncate text-xs text-muted">{date(t.executed_at)}</div>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <div className={t.side === 'buy' ? 'text-up' : 'text-down'}>
                    {t.side === 'buy' ? '+' : '−'}
                    {qty(t.quantity)} {t.symbol}
                  </div>
                  <div className="text-xs text-muted">
                    @ {price(t.price)} · {usd(t.quantity * t.price)}
                  </div>
                  {realized.has(t.id) && <div className={`text-xs ${pnlClass(realized.get(t.id)!)}`}>P&amp;L {usd(realized.get(t.id)!, { sign: true })}</div>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
