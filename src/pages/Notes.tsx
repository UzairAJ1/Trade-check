import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { CoinIcon } from '../components/CoinIcon'
import { PageHeader } from '../components/Layout'
import { useData } from '../hooks/useData'
import { useNotes, type Note } from '../hooks/useNotes'
import { date, price, qty } from '../lib/format'

type Filter = 'all' | 'mine' | 'trades'

export function Notes() {
  const { notes, loading, error, saveNote, deleteNote } = useNotes()
  const { trades } = useData()
  const [filter, setFilter] = useState<Filter>('all')
  const [coin, setCoin] = useState('ALL')

  const tradeNotes = useMemo(() => trades.filter((t) => t.notes?.trim()).reverse(), [trades])
  const symbols = useMemo(() => [...new Set(trades.map((t) => t.symbol))].sort(), [trades])
  const coinFilters = useMemo(
    () => [...new Set([...notes.map((n) => n.symbol), ...tradeNotes.map((t) => t.symbol)].filter(Boolean) as string[])].sort(),
    [notes, tradeNotes],
  )

  // one list of boxes, newest first
  const boxes = useMemo(() => {
    const mine = filter === 'trades' ? [] : notes.map((n) => ({ kind: 'note' as const, at: n.created_at, note: n }))
    const fromTrades = filter === 'mine' ? [] : tradeNotes.map((t) => ({ kind: 'trade' as const, at: t.executed_at, trade: t }))
    return [...mine, ...fromTrades]
      .filter((b) => coin === 'ALL' || (b.kind === 'note' ? b.note.symbol : b.trade.symbol) === coin)
      .sort((a, b) => b.at.localeCompare(a.at))
  }, [notes, tradeNotes, filter, coin])

  return (
    <div>
      <PageHeader title="Notes" />

      <Composer symbols={symbols} onSave={(n) => saveNote(n)} disabled={!!error && !notes.length} />

      {error && <div className="card mb-4 border-down/40 p-4 text-sm text-down">{error}</div>}

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['all', 'mine', 'trades'] as const).map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'mine' ? 'My notes' : 'Trade notes'}
          </Chip>
        ))}
        {coinFilters.length > 0 && <span className="mx-1 w-px shrink-0 bg-line" />}
        {coinFilters.length > 0 &&
          ['ALL', ...coinFilters].map((s) => (
            <Chip key={s} active={coin === s} onClick={() => setCoin(s)}>
              {s === 'ALL' ? 'Any coin' : s}
            </Chip>
          ))}
      </div>

      {loading && !boxes.length ? (
        <p className="py-10 text-center text-sm text-muted">Loading…</p>
      ) : !boxes.length ? (
        <p className="py-10 text-center text-sm text-muted">No notes yet. Write your first one above.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {boxes.map((b) =>
            b.kind === 'note' ? (
              <NoteBox key={b.note.id} note={b.note} symbols={symbols} onSave={saveNote} onDelete={deleteNote} />
            ) : (
              <Link key={b.trade.id} to={`/trade/${b.trade.id}`} className="card block p-4 transition hover:bg-white/[0.06]">
                <div className="mb-2 flex items-center gap-2 text-xs">
                  <CoinIcon symbol={b.trade.symbol} size={20} />
                  <span className={`rounded-md px-1.5 py-0.5 font-semibold ${b.trade.side === 'buy' ? 'bg-up/15 text-up' : 'bg-down/15 text-down'}`}>
                    {b.trade.side.toUpperCase()}
                  </span>
                  <span className="text-muted tabular-nums">
                    {qty(b.trade.quantity)} {b.trade.symbol} @ {price(b.trade.price)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{b.trade.notes}</p>
                <div className="mt-3 text-[11px] text-muted">Trade note · {date(b.trade.executed_at)}</div>
              </Link>
            ),
          )}
        </div>
      )}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium ${active ? 'btn-grad' : 'bg-white/5 text-muted'}`}>
      {children}
    </button>
  )
}

function CoinSelect({ value, onChange, symbols }: { value: string; onChange: (s: string) => void; symbols: string[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="field w-auto py-2 text-sm" aria-label="Coin">
      <option value="">No coin</option>
      {symbols.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  )
}

function Composer({ symbols, onSave, disabled }: { symbols: string[]; onSave: (n: { body: string; symbol: string | null }) => Promise<void>; disabled: boolean }) {
  const [body, setBody] = useState('')
  const [symbol, setSymbol] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    setErr(null)
    try {
      await onSave({ body, symbol: symbol || null })
      setBody('')
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-4 p-3">
      <textarea
        className="field min-h-24 resize-y border-0 bg-transparent p-2 focus:shadow-none"
        placeholder="Write a note… (plan, lesson, idea)"
        value={body}
        maxLength={5000}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <CoinSelect value={symbol} onChange={setSymbol} symbols={symbols} />
        <button disabled={busy || disabled || !body.trim()} className="btn-grad rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-40">
          {busy ? 'Saving…' : 'Add note'}
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-down">{err}</p>}
    </form>
  )
}

function NoteBox({
  note,
  symbols,
  onSave,
  onDelete,
}: {
  note: Note
  symbols: string[]
  onSave: (n: { body: string; symbol: string | null }, id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState(note.body)
  const [symbol, setSymbol] = useState(note.symbol ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setErr(null)
    try {
      await fn()
      setEditing(false)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <div className="card p-3 ring-1 ring-violet/40">
        <textarea className="field min-h-28 resize-y" value={body} maxLength={5000} autoFocus onChange={(e) => setBody(e.target.value)} />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CoinSelect value={symbol} onChange={setSymbol} symbols={symbols.includes(symbol) || !symbol ? symbols : [symbol, ...symbols]} />
          <span className="flex-1" />
          <button
            onClick={() => confirm('Delete this note?') && run(() => onDelete(note.id))}
            disabled={busy}
            className="rounded-full px-3 py-2 text-sm text-down hover:bg-down/10"
          >
            Delete
          </button>
          <button onClick={() => setEditing(false)} disabled={busy} className="rounded-full px-3 py-2 text-sm text-muted hover:text-ink">
            Cancel
          </button>
          <button
            onClick={() => run(() => onSave({ body, symbol: symbol || null }, note.id))}
            disabled={busy || !body.trim()}
            className="btn-grad rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Save
          </button>
        </div>
        {err && <p className="mt-2 text-xs text-down">{err}</p>}
      </div>
    )
  }

  return (
    <button onClick={() => setEditing(true)} className="card block w-full p-4 text-left transition hover:bg-white/[0.06]">
      {note.symbol && (
        <div className="mb-2 flex items-center gap-2 text-xs font-medium">
          <CoinIcon symbol={note.symbol} size={20} />
          {note.symbol}
        </div>
      )}
      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{note.body}</p>
      <div className="mt-3 text-[11px] text-muted">
        {date(note.created_at)}
        {note.updated_at !== note.created_at && ' · edited'}
      </div>
    </button>
  )
}
