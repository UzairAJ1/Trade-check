import { useMemo } from 'react'
import { computePositions, summarize, withPrices, type PositionWithPrice, type Summary } from '../lib/pnl'
import type { Ticker } from '../lib/binance'
import { useData } from './useData'
import { usePrices } from './usePrices'

export function usePortfolio(): {
  positions: PositionWithPrice[]
  summary: Summary
  tickers: Record<string, Ticker>
  updatedAt: number | null
  loading: boolean
} {
  const { trades, loading } = useData()
  const raw = useMemo(() => {
    try {
      return computePositions(trades)
    } catch {
      return new Map()
    }
  }, [trades])
  const { tickers, updatedAt } = usePrices([...raw.keys()])
  const positions = useMemo(() => {
    const prices: Record<string, number> = {}
    for (const [s, t] of Object.entries(tickers)) prices[s] = t.price
    return withPrices(raw.values(), prices)
  }, [raw, tickers])
  const summary = useMemo(() => summarize(positions), [positions])
  return { positions, summary, tickers, updatedAt, loading }
}
