import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { sortTrades, validateTrades, type Trade } from '../lib/pnl'
import { useAuth } from './useAuth'

export interface Target {
  symbol: string
  take_profit: number | null
  stop_loss: number | null
}

export type TradeInput = Omit<Trade, 'id'>

interface DataState {
  trades: Trade[]
  targets: Record<string, Target>
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  saveTrade: (input: TradeInput, id?: string) => Promise<void>
  deleteTrade: (id: string) => Promise<void>
  saveTarget: (t: Target) => Promise<void>
}

const DataContext = createContext<DataState | null>(null)
const CACHE_KEY = 'tc.cache.v1'

// numeric columns come back from Postgres as strings
const toTrade = (r: Record<string, unknown>): Trade => ({
  id: String(r.id),
  symbol: String(r.symbol),
  side: r.side as Trade['side'],
  quantity: Number(r.quantity),
  price: Number(r.price),
  fee: Number(r.fee ?? 0),
  executed_at: String(r.executed_at),
  wallet: (r.wallet as string) ?? 'Exodus',
  notes: (r.notes as string | null) ?? null,
})
const num = (v: unknown) => (v == null ? null : Number(v))

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [trades, setTrades] = useState<Trade[]>([])
  const [targets, setTargets] = useState<Record<string, Target>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!userId) return
    const [tr, tg] = await Promise.all([
      supabase.from('trades').select('*').order('executed_at'),
      supabase.from('targets').select('*'),
    ])
    if (tr.error || tg.error) {
      setError((tr.error ?? tg.error)!.message)
    } else {
      const t = sortTrades(tr.data.map(toTrade))
      const g: Record<string, Target> = {}
      for (const r of tg.data) g[r.symbol] = { symbol: r.symbol, take_profit: num(r.take_profit), stop_loss: num(r.stop_loss) }
      setTrades(t)
      setTargets(g)
      setError(null)
      localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, trades: t, targets: g }))
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setTrades([])
      setTargets({})
      setLoading(true)
      return
    }
    // show the last known data straight away (and when offline), then refresh
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
      if (cached?.userId === userId) {
        setTrades(cached.trades)
        setTargets(cached.targets)
        setLoading(false)
      }
    } catch {
      /* ignore */
    }
    reload()
  }, [userId, reload])

  const saveTrade = useCallback(
    async (input: TradeInput, id?: string) => {
      const next = id ? trades.map((t) => (t.id === id ? { ...input, id } : t)) : [...trades, { ...input, id: 'new' }]
      const problem = validateTrades(next)
      if (problem) throw new Error(problem)
      const row = { ...input, symbol: input.symbol.toUpperCase() }
      const { error } = id ? await supabase.from('trades').update(row).eq('id', id) : await supabase.from('trades').insert(row)
      if (error) throw new Error(error.message)
      await reload()
    },
    [trades, reload],
  )

  const deleteTrade = useCallback(
    async (id: string) => {
      const problem = validateTrades(trades.filter((t) => t.id !== id))
      if (problem) throw new Error(`Deleting this would break later sells. ${problem}`)
      const { error } = await supabase.from('trades').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await reload()
    },
    [trades, reload],
  )

  const saveTarget = useCallback(
    async (t: Target) => {
      const { error } = await supabase
        .from('targets')
        .upsert({ ...t, user_id: userId, updated_at: new Date().toISOString() }, { onConflict: 'user_id,symbol' })
      if (error) throw new Error(error.message)
      await reload()
    },
    [userId, reload],
  )

  const value = useMemo(
    () => ({ trades, targets, loading, error, reload, saveTrade, deleteTrade, saveTarget }),
    [trades, targets, loading, error, reload, saveTrade, deleteTrade, saveTarget],
  )
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData(): DataState {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData outside DataProvider')
  return ctx
}
