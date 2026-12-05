import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CoinIcon } from '../components/CoinIcon'
import { PageHeader } from '../components/Layout'
import { usePrices } from '../hooks/usePrices'
import { fetchSymbols } from '../lib/binance'
import { pct, pnlClass, price } from '../lib/format'
import { POPULAR } from './TradeForm'

export function Markets() {
  const [all, setAll] = useState<string[]>([])
  const [query, setQuery] = useState('')
  useEffect(() => {
    fetchSymbols().then(setAll).catch(() => setAll([]))
  }, [])

  const list = useMemo(() => {
    const q = query.trim().toUpperCase()
    if (!q) return POPULAR
    return all.filter((s) => s.startsWith(q)).concat(all.filter((s) => !s.startsWith(q) && s.includes(q))).slice(0, 20)
  }, [all, query])
  const { tickers } = usePrices(list)

  return (
    <div>
      <PageHeader title="Markets" />
      <input className="field mb-4" placeholder="Search any USDT pair" value={query} onChange={(e) => setQuery(e.target.value)} />
      <section className="card overflow-hidden">
        <ul>
          {list.map((s, i) => {
            const t = tickers[s]
            return (
              <li key={s}>
                <Link to={`/coin/${s}`} className={`flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] ${i ? 'border-t border-line' : ''}`}>
                  <CoinIcon symbol={s} size={36} />
                  <div className="flex-1 font-medium">
                    {s}
                    <span className="text-muted">/USDT</span>
                  </div>
                  <div className="text-right tabular-nums">
                    <div>{t ? price(t.price) : '—'}</div>
                    {t && <div className={`text-xs ${pnlClass(t.changePct)}`}>{pct(t.changePct)}</div>}
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
