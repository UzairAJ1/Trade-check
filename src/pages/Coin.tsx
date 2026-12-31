import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CoinChart } from '../components/CoinChart'
import { CoinIcon } from '../components/CoinIcon'
import { PageHeader } from '../components/Layout'
import { useData } from '../hooks/useData'
import { usePortfolio } from '../hooks/usePortfolio'
import { usePrices } from '../hooks/usePrices'
import type { Interval } from '../lib/binance'
import { date, pct, pnlClass, price, qty, usd } from '../lib/format'
import { realizedPerSell } from '../lib/pnl'
import { resolveTargets } from '../lib/targets'
import { commodity } from '../lib/commodities'


export function Coin() {
  const symbol = (useParams().symbol ?? '').toUpperCase()
  const [interval, setTimeframe] = useState<Interval>(() => (localStorage.getItem('tc.interval') as Interval) || '1d')
  const { trades, targets, saveTarget } = useData()
  const { positions } = usePortfolio()
  const { tickers } = usePrices([symbol])
  const ticker = tickers[symbol]
  const pos = positions.find((p) => p.symbol === symbol)
  const coinTrades = useMemo(() => trades.filter((t) => t.symbol === symbol), [trades, symbol])
  const perSell = useMemo(() => realizedPerSell(trades), [trades])
  const target = targets[symbol]
  const metal = commodity(symbol)

  useEffect(() => localStorage.setItem('tc.interval', interval), [interval])

  const isOpen = !!pos && pos.quantity > 0 && !!pos.openedAt
  const entry = pos?.avgCost ?? 0
  const { tp, sl } = resolveTargets(entry, target)

  const chartPosition = useMemo(
    () => (isOpen ? { openedAt: pos!.openedAt!, entry, takeProfit: tp, stopLoss: sl } : null),
    [isOpen, pos?.openedAt, entry, tp, sl],
  )

  const live = ticker?.price ?? pos?.price ?? null

  return (
    <div>
      <PageHeader
        back
        title=""
        right={
          <div className="flex items-center gap-2">
            {isOpen && (
              <Link
                to={`/trade/new?symbol=${symbol}&side=sell&qty=${pos!.quantity}`}
                className="rounded-full bg-down px-4 py-2 text-sm font-semibold text-bg"
              >
                Sell
              </Link>
            )}
            <Link to={`/trade/new?symbol=${symbol}`} className="btn-grad rounded-full px-4 py-2 text-sm font-semibold">
              + Trade
            </Link>
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <CoinIcon symbol={symbol} size={44} />
        <div className="flex-1">
          <div className="text-lg font-semibold">
            {metal ? metal.name : symbol}
            <span className="text-muted">{metal ? ` · ${symbol} · per oz` : '/USDT'}</span>
          </div>
          <div className="tabular-nums">
            {live != null ? price(live) : '—'}
            {ticker && !metal && <span className={`ml-2 text-sm ${pnlClass(ticker.changePct)}`}>{pct(ticker.changePct)} 24h</span>}
          </div>
        </div>
        {!metal && <div className="flex rounded-full bg-white/5 p-1 text-sm">
          {(['1d', '1w'] as const).map((iv) => (
            <button
              key={iv}
              onClick={() => setTimeframe(iv)}
              className={`rounded-full px-3.5 py-1 font-medium transition ${interval === iv ? 'btn-grad' : 'text-muted hover:text-ink'}`}
            >
              {iv === '1d' ? '1D' : '1W'}
            </button>
          ))}
        </div>}
      </div>

      {!metal && (
        <div className="card mb-4 overflow-hidden p-2">
          <CoinChart symbol={symbol} interval={interval} trades={coinTrades} position={chartPosition} livePrice={ticker?.price} />
        </div>
      )}

      {pos && (
        <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Cell label="Holding" value={`${qty(pos.quantity)} ${metal ? 'oz' : symbol}`} />
          <Cell label="Avg entry" value={pos.quantity > 0 ? price(pos.avgCost) : '—'} />
          <Cell label="Value" value={usd(pos.value)} />
          <Cell label="Unrealized" value={`${usd(pos.unrealized, { sign: true })}`} sub={pct(pos.unrealizedPct)} tone={pos.unrealized} />
          <Cell label="Realized" value={usd(pos.realized, { sign: true })} tone={pos.realized} />
          <Cell label="Fees paid" value={usd(pos.fees)} />
        </section>
      )}

      {isOpen && <TargetsEditor key={`${symbol}-${target?.take_profit}-${target?.stop_loss}`} symbol={symbol} entry={entry} tp={tp} sl={sl} isDefault={!target} holding={pos!.quantity} onSave={saveTarget} />}

      <section className="card overflow-hidden">
        <div className="px-4 pb-2 pt-4 text-xs font-medium uppercase tracking-wider text-muted">Trades</div>
        {!coinTrades.length && <div className="px-4 pb-6 text-sm text-muted">No {symbol} trades yet.</div>}
        <ul>
          {[...coinTrades].reverse().map((t) => (
            <li key={t.id}>
              <Link to={`/trade/${t.id}`} className="flex items-center gap-3 border-t border-line px-4 py-3 hover:bg-white/[0.03]">
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${t.side === 'buy' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}>
                  {t.side.toUpperCase()}
                </span>
                <div className="flex-1 text-sm">
                  <div className="tabular-nums">
                    {qty(t.quantity)} @ {price(t.price)}
                  </div>
                  <div className="text-xs text-muted">{date(t.executed_at)}</div>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <div>{usd(t.quantity * t.price)}</div>
                  {perSell.has(t.id) && <div className={`text-xs ${pnlClass(perSell.get(t.id)!)}`}>{usd(perSell.get(t.id)!, { sign: true })}</div>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Cell({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: number }) {
  const cls = tone == null ? '' : pnlClass(tone)
  return (
    <div className="card p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</div>
      <div className={`mt-1 truncate font-semibold tabular-nums ${cls}`}>{value}</div>
      {sub && <div className={`text-xs tabular-nums ${cls}`}>{sub}</div>}
    </div>
  )
}

function TargetsEditor(props: {
  symbol: string
  entry: number
  tp: number
  sl: number
  isDefault: boolean
  holding: number
  onSave: (t: { symbol: string; take_profit: number | null; stop_loss: number | null }) => Promise<void>
}) {
  const { symbol, entry, holding } = props
  const round = (n: number) => String(+n.toPrecision(6))
  const [tp, setTp] = useState(round(props.tp))
  const [sl, setSl] = useState(round(props.sl))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const tpN = +tp, slN = +sl
  const valid = tpN > entry && slN > 0 && slN < entry
  const reward = (tpN - entry) * holding
  const risk = (entry - slN) * holding
  const changed = props.isDefault || round(props.tp) !== tp || round(props.sl) !== sl

  async function save() {
    setBusy(true)
    setErr(null)
    try {
      await props.onSave({ symbol, take_profit: tpN, stop_loss: slN })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card mb-4 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="text-xs font-medium uppercase tracking-wider text-muted">Long position</div>
        {props.isDefault && <div className="text-xs text-muted">Using defaults (+10% / −5%)</div>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs text-up">Take profit</span>
          <input className="field tabular-nums" inputMode="decimal" value={tp} onChange={(e) => setTp(e.target.value)} />
          {tpN > 0 && <span className="mt-1 block text-xs text-muted">{pct(((tpN - entry) / entry) * 100)} · {usd(reward, { sign: true })}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-down">Stop loss</span>
          <input className="field tabular-nums" inputMode="decimal" value={sl} onChange={(e) => setSl(e.target.value)} />
          {slN > 0 && <span className="mt-1 block text-xs text-muted">{pct(((slN - entry) / entry) * 100)} · {usd(-risk)}</span>}
        </label>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-sm text-muted">
          Risk/Reward <span className="font-semibold text-ink">{valid && risk > 0 ? (reward / risk).toFixed(2) : '—'}</span>
        </span>
        <button
          onClick={save}
          disabled={!valid || busy || !changed}
          className="btn-grad rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-40"
        >
          {busy ? 'Saving…' : 'Save'}
        </button>
      </div>
      {!valid && <p className="mt-2 text-xs text-down">Take profit must be above entry ({price(entry)}) and stop loss below it.</p>}
      {err && <p className="mt-2 text-xs text-down">{err}</p>}
    </section>
  )
}
