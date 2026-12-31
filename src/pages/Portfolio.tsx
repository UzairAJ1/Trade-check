import { Link } from 'react-router-dom'
import { CoinIcon } from '../components/CoinIcon'
import { SettingsButton } from '../components/Layout'
import { usePortfolio } from '../hooks/usePortfolio'
import { useData } from '../hooks/useData'
import { usePkr } from '../hooks/usePkr'
import { PnlByCoin } from '../components/PnlByCoin'
import { TpProgress } from '../components/TpProgress'
import { RateEditor } from '../components/RateEditor'
import { CashCard } from '../components/CashCard'
import { TradeBars } from '../components/TradeBars'
import { useWithdrawals } from '../hooks/useWithdrawals'
import { useInvestments } from '../hooks/useInvestments'
import { salesProceeds, type PositionWithPrice } from '../lib/pnl'
import { useMemo } from 'react'
import { isCommodity } from '../lib/commodities'
import { pct, pkr, pnlClass, price, qty, usd } from '../lib/format'

function Stat({ label, value, sub, rate }: { label: string; value: number; sub?: string; rate: number | null }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-1.5 text-lg font-semibold tabular-nums ${pnlClass(value)}`}>{usd(value, { sign: true })}</div>
      {rate != null && <div className={`text-sm tabular-nums ${pnlClass(value)}`}>{pkr(value, rate, { sign: true })}</div>}
      {sub && <div className={`text-xs tabular-nums ${pnlClass(value)}`}>{sub}</div>}
    </div>
  )
}

export function Portfolio() {
  const { positions, summary, tickers, updatedAt, loading } = usePortfolio()
  const { error, targets, trades } = useData()
  const wd = useWithdrawals()
  const inv = useInvestments()
  const fx = usePkr()
  const rate = fx.rate
  const open = positions.filter((p) => p.quantity > 0)
  const closed = positions.filter((p) => p.quantity === 0)
  const cash = useMemo(() => Math.max(0, salesProceeds(trades) - wd.total), [trades, wd.total])
  const balance = summary.value + cash

  return (
    <div>
      <div className="-mb-4 flex justify-end">
        <SettingsButton />
      </div>
      <section className="pb-6 pt-2 text-center">
        <div className="text-sm text-muted">Portfolio balance</div>
        <div className="mt-2 text-4xl font-light tracking-tight tabular-nums sm:text-5xl">
          {balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          <span className="ml-2 text-lg font-normal text-muted">USDT</span>
        </div>
        {rate != null && <div className="mt-1 text-sm text-muted tabular-nums">≈ {pkr(balance, rate)}</div>}
        <div className="mt-1 text-xs text-muted tabular-nums">Holdings {usd(summary.value)} · Cash {usd(cash)}</div>
        <div className={`mt-2 text-sm tabular-nums ${pnlClass(summary.total)}`}>
          {usd(summary.total, { sign: true })}
          {rate != null && <> · {pkr(summary.total, rate, { sign: true })}</>} total P&amp;L
        </div>
        <div className="mt-1.5">
          <RateEditor fx={fx} />
        </div>
        {error && <div className="mt-3 text-xs text-down">Sync error: {error}</div>}
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3">
        <Stat label="Unrealized" value={summary.unrealized} sub={pct(summary.unrealizedPct)} rate={rate} />
        <Stat label="Realized" value={summary.realized} rate={rate} />
      </section>

      <CashCard cash={cash} withdrawn={wd.total} withdrawals={wd.withdrawals} rate={rate} error={wd.error} onAdd={wd.addWithdrawal} onDelete={wd.deleteWithdrawal} />

      <TradeBars trades={trades} investments={inv.investments} rate={rate} error={inv.error} onAdd={inv.addInvestment} onDelete={inv.deleteInvestment} />

      {open.length > 0 && <Allocation positions={open} total={summary.value} />}

      <TpProgress positions={open} targets={targets} />

      {positions.length > 0 && <PnlByCoin positions={positions} rate={rate} />}

      <section className="card mb-6 overflow-hidden">
        <div className="flex items-center justify-between px-4 pb-2 pt-4 text-xs font-medium uppercase tracking-wider text-muted">
          <span>Assets</span>
          <span>{updatedAt ? `Live · ${new Date(updatedAt).toLocaleTimeString()}` : 'Fetching prices…'}</span>
        </div>
        {open.length > 0 && (
          <div className="flex items-baseline justify-between px-4 pb-3">
            <span className="text-sm text-muted">Total value</span>
            <span className="text-right tabular-nums">
              <span className="text-lg font-semibold">{usd(summary.value)}</span>
              {rate != null && <span className="block text-xs text-muted">≈ {pkr(summary.value, rate)}</span>}
            </span>
          </div>
        )}
        {loading && !positions.length ? (
          <div className="px-4 py-10 text-center text-sm text-muted">Loading…</div>
        ) : !positions.length ? (
          <div className="px-4 py-12 text-center">
            <p className="text-muted">No trades yet.</p>
            <Link to="/trade/new" className="btn-grad mt-4 inline-block rounded-full px-6 py-2.5 text-sm font-semibold">
              Add your first trade
            </Link>
          </div>
        ) : !open.length ? (
          <div className="border-t border-line px-4 py-8 text-center text-sm text-muted">No open positions. Everything is sold.</div>
        ) : (
          <ul>
            {open.map((p) => (
              <AssetRow key={p.symbol} p={p} chg={tickers[p.symbol]?.changePct} />
            ))}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section className="card overflow-hidden">
          <div className="px-4 pb-2 pt-4 text-xs font-medium uppercase tracking-wider text-muted">Previous assets</div>
          <ul>
            {closed.map((p) => (
              <AssetRow key={p.symbol} p={p} chg={tickers[p.symbol]?.changePct} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function AssetRow({ p, chg }: { p: PositionWithPrice; chg?: number }) {
  return (
    <li>
      <Link to={`/coin/${p.symbol}`} className="flex items-center gap-3 border-t border-line px-4 py-3.5 transition hover:bg-white/[0.03]">
        <CoinIcon symbol={p.symbol} />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{p.symbol}</div>
          <div className="truncate text-xs text-muted tabular-nums">
            {p.price != null ? `${price(p.price)}` : '—'}
            {chg != null && <span className={`ml-1.5 ${pnlClass(chg)}`}>{pct(chg)}</span>}
          </div>
        </div>
        <div className="text-right tabular-nums">
          {p.quantity > 0 ? (
            <>
              <div className="font-medium">{usd(p.value)}</div>
              <div className="text-xs text-muted">
                {qty(p.quantity)} {isCommodity(p.symbol) ? 'oz ' : ''}{p.symbol}
              </div>
              <div className={`text-xs ${pnlClass(p.unrealized)}`}>
                {usd(p.unrealized, { sign: true })} ({pct(p.unrealizedPct)})
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-muted">Realized P&amp;L</div>
              <div className={`text-sm ${pnlClass(p.realized)}`}>{usd(p.realized, { sign: true })}</div>
            </>
          )}
        </div>
      </Link>
    </li>
  )
}

const COLORS = ['#00bfff', '#8c66fc', '#26d0a2', '#ffb547', '#ff6b81', '#5b8cff', '#c56bff']

function Allocation({ positions, total }: { positions: { symbol: string; value: number }[]; total: number }) {
  if (total <= 0) return null
  return (
    <section className="mb-6">
      <div className="flex h-2 overflow-hidden rounded-full bg-white/5">
        {positions.map((p, i) => (
          <div key={p.symbol} style={{ width: `${(p.value / total) * 100}%`, background: COLORS[i % COLORS.length] }} />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {positions.map((p, i) => (
          <span key={p.symbol} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            {p.symbol} {((p.value / total) * 100).toFixed(1)}%
          </span>
        ))}
      </div>
    </section>
  )
}
