import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CoinIcon } from '../components/CoinIcon'
import { PageHeader } from '../components/Layout'
import { useData } from '../hooks/useData'
import { fetchSymbols, fetchTickers } from '../lib/binance'
import { price as fmtPrice, toLocalInput, usd } from '../lib/format'
import { heldAt, type Side } from '../lib/pnl'
import { COMMODITIES, UNITS, commodity, isCommodity, type UnitId } from '../lib/commodities'

export function TradeForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { trades, saveTrade, deleteTrade, loading } = useData()
  const existing = id ? trades.find((t) => t.id === id) : undefined

  const [symbol, setSymbol] = useState(params.get('symbol')?.toUpperCase() ?? '')
  const [side, setSide] = useState<Side>((params.get('side') as Side) || 'buy')
  const [quantity, setQuantity] = useState(id ? '' : params.get('qty') ?? '')
  const [price, setPrice] = useState('')
  const [fee, setFee] = useState('0')
  const [when, setWhen] = useState(toLocalInput(new Date().toISOString()))
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [livePrice, setLivePrice] = useState<number | null>(null)
  const [unit, setUnit] = useState<UnitId>('oz')

  // fill the form when editing
  useEffect(() => {
    if (!existing) return
    setSymbol(existing.symbol)
    setSide(existing.side)
    setQuantity(String(existing.quantity))
    setPrice(String(existing.price))
    setFee(String(existing.fee))
    setWhen(toLocalInput(existing.executed_at))
    setNotes(existing.notes ?? '')
  }, [existing])

  // live price for the chosen coin; prefill price for new trades
  useEffect(() => {
    setLivePrice(null)
    if (!symbol) return
    let alive = true
    fetchTickers([symbol]).then((t) => {
      if (!alive) return
      const p = t[symbol]?.price ?? null
      setLivePrice(p)
      if (p != null && !id && !isCommodity(symbol)) setPrice((cur) => cur || String(p))
    })
    return () => {
      alive = false
    }
  }, [symbol, id])

  const metal = isCommodity(symbol)
  const ozPerUnit = metal ? UNITS.find((u) => u.id === unit)!.oz : 1
  // The form shows amount and price in the chosen unit; trades are stored per troy ounce.
  const q = +quantity * ozPerUnit, p = +price / ozPerUnit, f = +fee || 0
  const livePerUnit = livePrice != null ? livePrice * ozPerUnit : null
  const total = q * p + (side === 'buy' ? f : -f)
  const holding = useMemo(() => {
    if (!symbol || !when || Number.isNaN(Date.parse(when))) return null
    return heldAt(trades, symbol, new Date(when).toISOString(), id)
  }, [trades, symbol, when, id])
  const valid = !!symbol && q > 0 && p > 0 && f >= 0 && !!when

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setErr(null)
    try {
      await saveTrade(
        { symbol, side, quantity: q, price: p, fee: f, executed_at: new Date(when).toISOString(), wallet: 'Exodus', notes: notes.trim() || null },
        id,
      )
      navigate(`/coin/${symbol}`, { replace: true })
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!id || !confirm('Delete this trade?')) return
    setBusy(true)
    try {
      await deleteTrade(id)
      navigate(-1)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  if (id && !existing) {
    return (
      <div>
        <PageHeader back title="Edit trade" />
        <p className="text-muted">{loading ? 'Loading…' : 'Trade not found.'}</p>
      </div>
    )
  }

  return (
    <div>
      <PageHeader back title={id ? 'Edit trade' : 'New trade'} />
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 rounded-full bg-white/5 p-1">
          {(['buy', 'sell'] as const).map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => setSide(s)}
              className={`rounded-full py-2.5 text-sm font-semibold capitalize transition ${
                side === s ? (s === 'buy' ? 'bg-up text-bg' : 'bg-down text-bg') : 'text-muted'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <SymbolPicker value={symbol} onChange={(s) => { setSymbol(s); if (!id) setPrice('') }} />

        {metal && (
          <div className="grid grid-cols-4 rounded-full bg-white/5 p-1 text-xs">
            {UNITS.map((u) => (
              <button
                type="button"
                key={u.id}
                onClick={() => {
                  // keep the same price per ounce when switching units
                  if (price) setPrice(String(+(+price * (u.oz / ozPerUnit)).toPrecision(8)))
                  if (quantity) setQuantity(String(+(+quantity * (ozPerUnit / u.oz)).toPrecision(8)))
                  setUnit(u.id)
                }}
                className={`rounded-full py-2 font-semibold transition ${unit === u.id ? 'btn-grad' : 'text-muted'}`}
              >
                {u.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Labeled label={metal ? `Amount (${unit})` : 'Amount'}>
            <input className="field tabular-nums" inputMode="decimal" placeholder="0.00" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </Labeled>
          <Labeled
            label={metal ? `Price per ${unit} (USDT)` : 'Price (USDT)'}
            hint={livePerUnit != null ? <button type="button" className="text-cyan" onClick={() => setPrice(String(+livePerUnit.toPrecision(8)))}>{metal ? 'Spot' : 'Live'} {fmtPrice(livePerUnit)}</button> : null}
          >
            <input className="field tabular-nums" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </Labeled>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Labeled label="Fee (USDT)">
            <input className="field tabular-nums" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
          </Labeled>
          <Labeled label="Date & time">
            <input className="field" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
          </Labeled>
        </div>

        {id && existing && side !== existing.side && (
          <p className="rounded-xl bg-down/10 p-3 text-sm text-down">
            You're editing an existing {existing.side} and switching it to a {side}. That replaces the original {existing.side}. To close a position, go back and add a new sell instead.
          </p>
        )}

        {metal && (
          <p className="text-xs text-muted">
            Stored as {+q.toPrecision(8) || 0} troy oz at {p > 0 ? fmtPrice(p) : '—'} USDT/oz. If you paid a dealer premium over spot, enter what you actually paid and the app will show that gap as a loss until the metal's price catches up.
          </p>
        )}

        {side === 'sell' && holding && (
          <p className={`text-sm ${q > holding.held ? 'text-down' : 'text-muted'}`}>
            You hold {holding.held}{metal ? ' oz ' : ' '}{symbol} at this date &amp; time.
            {holding.held === 0 && holding.firstBuy && ` Your first ${symbol} buy is ${new Date(holding.firstBuy).toLocaleString()}, so set the sell after that.`}
            {holding.held === 0 && !holding.firstBuy && ` No ${symbol} buy is recorded yet.`}
            {holding.held > 0 && (
              <button type="button" className="ml-2 text-cyan" onClick={() => setQuantity(String(+(holding.held / ozPerUnit).toPrecision(10)))}>Use all</button>
            )}
          </p>
        )}

        <Labeled label="Notes">
          <textarea className="field min-h-20" placeholder="Optional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Labeled>

        <div className="card flex items-center justify-between p-4">
          <span className="text-sm text-muted">{side === 'buy' ? 'Total cost' : 'You receive'}</span>
          <span className="text-lg font-semibold tabular-nums">{valid ? usd(total) : '—'}</span>
        </div>

        {err && <p className="text-sm text-down">{err}</p>}

        <button disabled={!valid || busy} className="btn-grad w-full rounded-full py-3.5 font-semibold transition active:scale-[0.98] disabled:opacity-40">
          {busy ? 'Saving…' : id ? 'Save changes' : `Add ${side}`}
        </button>
        {id && (
          <button type="button" onClick={remove} disabled={busy} className="w-full rounded-full py-3 text-sm font-medium text-down hover:bg-down/10">
            Delete trade
          </button>
        )}
      </form>
    </div>
  )
}

function Labeled({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted">
        {label}
        {hint && <span className="text-xs">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

function SymbolPicker({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const [all, setAll] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetchSymbols().then(setAll).catch(() => setAll([]))
  }, [])

  const matches = useMemo(() => {
    const q = query.trim().toUpperCase()
    if (!q) return all.filter((s) => POPULAR.includes(s)).sort((a, b) => POPULAR.indexOf(a) - POPULAR.indexOf(b))
    return all.filter((s) => s.startsWith(q)).concat(all.filter((s) => !s.startsWith(q) && s.includes(q))).slice(0, 30)
  }, [all, query])

  const matchedMetals = useMemo(() => {
    const q = query.trim().toUpperCase()
    return COMMODITIES.filter((m) => !q || m.symbol.includes(q) || m.name.toUpperCase().includes(q))
  }, [query])

  if (!open && value) {
    const m = commodity(value)
    return (
      <button type="button" onClick={() => setOpen(true)} className="card flex w-full items-center gap-3 p-3 text-left">
        <CoinIcon symbol={value} size={36} />
        <div className="flex-1">
          <div className="font-semibold">{m ? m.name : value}</div>
          <div className="text-xs text-muted">{m ? `${value} · priced per troy oz` : `${value}/USDT`} · tap to change</div>
        </div>
      </button>
    )
  }

  return (
    <div className="card p-3">
      <input className="field mb-2" placeholder="Search coin (e.g. BTC, SOL)" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
      <div className="max-h-64 overflow-y-auto">
        {matchedMetals.length > 0 && <div className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-muted">Commodities</div>}
        {matchedMetals.map((m) => (
          <button
            type="button"
            key={m.symbol}
            onClick={() => {
              onChange(m.symbol)
              setOpen(false)
              setQuery('')
            }}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5"
          >
            <CoinIcon symbol={m.symbol} size={28} />
            <span className="font-medium">{m.name}</span>
            <span className="text-xs text-muted">{m.symbol} · per oz</span>
          </button>
        ))}
        {matchedMetals.length > 0 && matches.length > 0 && <div className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-muted">Crypto</div>}
        {!all.length && <div className="p-3 text-sm text-muted">Loading coins…</div>}
        {matches.map((s) => (
          <button
            type="button"
            key={s}
            onClick={() => {
              onChange(s)
              setOpen(false)
              setQuery('')
            }}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5"
          >
            <CoinIcon symbol={s} size={28} />
            <span className="font-medium">{s}</span>
            <span className="text-xs text-muted">/USDT</span>
          </button>
        ))}
        {query && all.length > 0 && !matches.length && <div className="p-3 text-sm text-muted">No USDT pair found for “{query}”.</div>}
      </div>
    </div>
  )
}

export const POPULAR = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'ADA', 'DOGE', 'TRX', 'LINK', 'AVAX', 'DOT', 'LTC', 'TON', 'SUI', 'PEPE']
