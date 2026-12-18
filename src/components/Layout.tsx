import { NavLink, Outlet, useNavigate } from 'react-router-dom'

const tab = ({ isActive }: { isActive: boolean }) =>
  `flex flex-col items-center gap-1 text-[11px] font-medium transition ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}

export function Layout() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <main className="flex-1 px-4 pb-28 pt-[max(env(safe-area-inset-top),1rem)]">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-3xl grid-cols-5 items-center px-2 py-2">
          <NavLink to="/" end className={tab}>
            <Icon d="M3 12h4l3-8 4 16 3-8h4" />
            Portfolio
          </NavLink>
          <NavLink to="/history" className={tab}>
            <Icon d="M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
            History
          </NavLink>
          <div className="flex justify-center">
            <button
              onClick={() => navigate('/trade/new')}
              aria-label="Add trade"
              className="btn-grad grid h-14 w-14 -translate-y-4 place-items-center rounded-full shadow-[0_8px_30px_rgba(140,102,252,0.45)] transition active:scale-95"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>
          <NavLink to="/notes" className={tab}>
            <Icon d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6ZM14 3v6h6M8 13h8M8 17h5" />
            Notes
          </NavLink>
          <NavLink to="/markets" className={tab}>
            <Icon d="M4 19V9M10 19V5M16 19v-7M22 19H2" />
            Markets
          </NavLink>
        </div>
      </nav>
    </div>
  )
}

export function PageHeader({ title, back, right }: { title: string; back?: boolean; right?: React.ReactNode }) {
  const navigate = useNavigate()
  return (
    <header className="mb-5 flex items-center gap-3">
      {back && (
        <button onClick={() => navigate(-1)} className="-ml-2 rounded-full p-2 text-muted hover:bg-white/5 hover:text-ink" aria-label="Back">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      )}
      <h1 className="flex-1 text-xl font-semibold tracking-tight">{title}</h1>
      {right}
    </header>
  )
}

export const GEAR_PATH = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z'

export function SettingsButton() {
  return (
    <NavLink to="/settings" aria-label="Settings" className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-ink">
      <Icon d={GEAR_PATH} />
    </NavLink>
  )
}
