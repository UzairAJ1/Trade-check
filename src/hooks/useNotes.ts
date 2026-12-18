import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './useAuth'

export interface Note {
  id: string
  symbol: string | null
  body: string
  created_at: string
  updated_at: string
}

const CACHE_KEY = 'tc.notes.v1'

export function useNotes() {
  const { session } = useAuth()
  const userId = session?.user.id
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
      return c?.userId === userId ? c.notes : []
    } catch {
      return []
    }
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('notes').select('*').order('created_at', { ascending: false })
    if (error) {
      setError(
        /notes|relation|schema cache/i.test(error.message)
          ? 'Notes table not found. Run the notes part of supabase/schema.sql in the Supabase SQL Editor.'
          : error.message,
      )
    } else {
      setNotes(data as Note[])
      setError(null)
      localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, notes: data }))
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    reload()
  }, [reload])

  const saveNote = useCallback(
    async (input: { body: string; symbol: string | null }, id?: string) => {
      const row = { body: input.body.trim(), symbol: input.symbol?.toUpperCase() || null }
      const { error } = id
        ? await supabase.from('notes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id)
        : await supabase.from('notes').insert(row)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  const deleteNote = useCallback(
    async (id: string) => {
      const { error } = await supabase.from('notes').delete().eq('id', id)
      if (error) throw new Error(error.message)
      await reload()
    },
    [reload],
  )

  return { notes, loading, error, saveNote, deleteNote }
}
