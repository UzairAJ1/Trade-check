import { PageHeader } from '../components/Layout'
import { useAuth } from '../hooks/useAuth'
import { useData } from '../hooks/useData'
import { usePkr } from '../hooks/usePkr'
import { RateEditor } from '../components/RateEditor'
import { supabase } from '../lib/supabase'

export function Settings() {
  const { session } = useAuth()
  const { trades, reload } = useData()
  const fx = usePkr()

  return (
    <div>
      <PageHeader back title="Settings" />
      <section className="card divide-y divide-line">
        <Row label="Signed in as" value={session?.user.email ?? '—'} />
        <Row label="Currency" value="USDT" />
        <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
          <span className="text-muted">PKR rate</span>
          <RateEditor fx={fx} className="text-right" />
        </div>
        <Row label="Cost method" value="Average cost" />
        <Row label="Wallet" value="Exodus" />
        <Row label="Trades" value={String(trades.length)} />
        <Row label="Prices" value="Binance (live, every 30s)" />
      </section>
      <div className="mt-6 space-y-3">
        <button onClick={() => reload()} className="w-full rounded-full border border-line py-3 text-sm font-medium text-muted hover:text-ink">
          Sync now
        </button>
        <button
          onClick={() => {
            localStorage.removeItem('tc.cache.v1')
            supabase.auth.signOut()
          }}
          className="w-full rounded-full py-3 text-sm font-medium text-down hover:bg-down/10"
        >
          Sign out
        </button>
      </div>
      <p className="mt-8 text-center text-xs text-muted">Trade Check · tracks trades only, never touches your wallet or keys.</p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
      <span className="text-muted">{label}</span>
      <span className="truncate font-medium">{value}</span>
    </div>
  )
}
