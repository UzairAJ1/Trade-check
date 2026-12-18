import { useCallback, useEffect, useState } from 'react'
import { cachedPkr, fetchPkr, type FxRate } from '../lib/fx'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'

export interface PkrState {
  /** PKR per 1 USDT actually used for display: your own rate if set, otherwise the market rate. */
  rate: number | null
  manual: boolean
  marketRate: number | null
  /** Save your own rate (synced to your account), or null to go back to the market rate. */
  setManualRate: (rate: number | null) => Promise<void>
}

export function usePkr(): PkrState {
  const { session } = useAuth()
  const manualRate = Number(session?.user.user_metadata?.pkr_rate) || null
  const [market, setMarket] = useState<FxRate | null>(() => cachedPkr())

  useEffect(() => {
    let alive = true
    const load = () => fetchPkr().then((r) => alive && r && setMarket(r))
    load()
    const id = setInterval(load, 30 * 60_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const setManualRate = useCallback(async (rate: number | null) => {
    const { error } = await supabase.auth.updateUser({ data: { pkr_rate: rate } })
    if (error) throw new Error(error.message)
  }, [])

  return {
    rate: manualRate ?? market?.rate ?? null,
    manual: manualRate != null,
    marketRate: market?.rate ?? null,
    setManualRate,
  }
}
