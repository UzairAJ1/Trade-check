import { useEffect, useState } from 'react'
import { fetchTickers, type Ticker } from '../lib/binance'

/** Live USDT prices, refreshed every 30s while the tab is visible. */
export function usePrices(symbols: string[]): { tickers: Record<string, Ticker>; updatedAt: number | null } {
  const key = [...new Set(symbols)].sort().join(',')
  const [state, setState] = useState<{ tickers: Record<string, Ticker>; updatedAt: number | null }>({ tickers: {}, updatedAt: null })

  useEffect(() => {
    let alive = true
    const list = key ? key.split(',') : []
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const tickers = await fetchTickers(list)
        if (alive) setState({ tickers, updatedAt: Date.now() })
      } catch {
        /* keep last prices */
      }
    }
    load()
    const id = setInterval(load, 30_000)
    document.addEventListener('visibilitychange', load)
    return () => {
      alive = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', load)
    }
  }, [key])

  return state
}
