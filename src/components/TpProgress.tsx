import { Link } from 'react-router-dom'
import type { Target } from '../hooks/useData'
import { price } from '../lib/format'
import type { PositionWithPrice } from '../lib/pnl'
import { resolveTargets, tpProgress } from '../lib/targets'

/** One bar per open coin: how far the price has travelled from average entry to take-profit. */
export function TpProgress({ positions, targets }: { positions: PositionWithPrice[]; targets: Record<string, Target> }) {
  const rows = positions.filter((p) => p.quantity > 0 && p.price != null)
  if (!rows.length) return null

  return (
    <section className="mb-6">
      <h2 className="mb-2.5 text-xs font-medium uppercase tracking-wider text-muted">Progress to take profit</h2>
      <ul className="space-y-3">
        {rows.map((p) => {
          const { tp, sl, isDefault } = resolveTargets(p.avgCost, targets[p.symbol])
          const g = tpProgress(p.price!, p.avgCost, tp, sl)
          return (
            <li key={p.symbol}>
              <Link to={`/coin/${p.symbol}`} className="block">
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {p.symbol}
                    {isDefault && <span className="ml-1.5 text-[11px] font-normal text-muted">default TP</span>}
                  </span>
                  <span className="tabular-nums">
                    {g.reached ? (
                      <span className="font-semibold text-up">TP reached ✓</span>
                    ) : g.belowEntry ? (
                      <span className="text-down">Below entry · {g.toSlPct > 0 ? `${g.toSlPct.toFixed(2)}% above SL` : 'at or below SL'}</span>
                    ) : (
                      <>
                        <span className="font-semibold">{(g.progress * 100).toFixed(0)}%</span>
                        <span className="text-muted"> · {g.toTpPct.toFixed(2)}% to go</span>
                      </>
                    )}
                  </span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-white/5"
                  role="progressbar"
                  aria-label={`${p.symbol} progress to take profit`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(g.progress * 100)}
                >
                  <div className={`h-full rounded-full ${g.reached ? 'bg-up' : 'btn-grad'}`} style={{ width: `${g.progress * 100}%` }} />
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
                  <span>Entry {price(p.avgCost)}</span>
                  <span>Now {price(p.price!)}</span>
                  <span>TP {price(tp)}</span>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
