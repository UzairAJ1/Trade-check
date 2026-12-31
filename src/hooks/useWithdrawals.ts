import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'

export interface Withdrawal {
  id: string
  amount: number
  note: string | null
  executed_at: string
}

const CACHE_KEY = 'tc.withdrawals.v1'

export function useWithdrawals() {
  const { session } = useAuth()
  const userId = session?.user.id
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
      return c?.userId === userId ? c.withdrawals : []
    } catch {
      return []
    }
  })
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('withdrawals').select('*').order('executed_at', { ascending: false })
    if (error) {
      setError(
        /withdrawals|relation|schema cache/i.test(error.message)
          ? 'Withdrawals table not found. Run the withdrawals part of supabase/schema.sql in the Supabase SQL Editor.'
          : error.message,
      )
    } else {
      const rows = data.map((r) => ({ id: String(r.id), amount: Number(r.amount), note: (r.note as string | null) ?? null, executed_at: String(r.executed_at) }))
      setWithdrawals(rows)
      setError(null)
      localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, withdrawals: rows }))
    }
  }, [userId])

  useEffect(() => {
    reload()
  }, [reload])

  const addWithdrawal = useCallback(
    async (input: { amount: number; note: string | null; executed_at: string }) => {
      const { error } = await supabase.from('withdrawals').insert(input)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  const deleteWithdrawal = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('withdrawals').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  const total = withdrawals.reduce((s, w) => s + w.amount, 0)
  return { withdrawals, total, error, addWithdrawal, deleteWithdrawal }
}
