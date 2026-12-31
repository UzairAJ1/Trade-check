import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'

export interface Investment {
  id: string
  amount: number // USDT
  amount_pkr: number | null
  note: string | null
  executed_at: string
}

const CACHE_KEY = 'tc.investments.v1'

export function useInvestments() {
  const { session } = useAuth()
  const userId = session?.user.id
  const [investments, setInvestments] = useState<Investment[]>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
      return c?.userId === userId ? c.rows : []
    } catch {
      return []
    }
  })
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('investments').select('*').order('executed_at', { ascending: true })
    if (error) {
      setError(
        /investments|relation|schema cache/i.test(error.message)
          ? 'Investments table not found. Run the investments part of supabase/schema.sql in the Supabase SQL Editor.'
          : error.message,
      )
      return
    }
    const rows = data.map((r) => ({
      id: String(r.id),
      amount: Number(r.amount),
      amount_pkr: r.amount_pkr == null ? null : Number(r.amount_pkr),
      note: (r.note as string | null) ?? null,
      executed_at: String(r.executed_at),
    }))
    setInvestments(rows)
    setError(null)
    localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, rows }))
  }, [userId])

  useEffect(() => {
    reload()
  }, [reload])

  const addInvestment = useCallback(
    async (input: { amount: number; amount_pkr: number | null; note: string | null; executed_at: string }) => {
      const { error } = await supabase.from('investments').insert(input)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  const deleteInvestment = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('investments').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  return { investments, error, addInvestment, deleteInvestment }
}
