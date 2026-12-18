import { useEffect, useState } from 'react'
import { cachedPkr, fetchPkr, type FxRate } from '../lib/fx'

/** PKR per 1 USDT, or null until known. */
export function usePkr(): FxRate | null {
  const [fx, setFx] = useState<FxRate | null>(() => cachedPkr())
  useEffect(() => {
    let alive = true
    const load = () => fetchPkr().then((r) => alive && r && setFx(r))
    load()
    const id = setInterval(load, 30 * 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])
  return fx
}
