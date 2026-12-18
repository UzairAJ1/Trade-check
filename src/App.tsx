import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { Layout } from './components/Layout'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { DataProvider } from './hooks/useData'
import { lazy, Suspense } from 'react'
import { History } from './pages/History'
import { Login } from './pages/Login'
import { Markets } from './pages/Markets'
import { Notes } from './pages/Notes'
import { Portfolio } from './pages/Portfolio'
import { Settings } from './pages/Settings'
import { TradeForm } from './pages/TradeForm'

const Coin = lazy(() => import('./pages/Coin').then((m) => ({ default: m.Coin })))

function Gate() {
  const { session, loading } = useAuth()
  if (loading) return <div className="grid min-h-dvh place-items-center text-muted">Loading…</div>
  if (!session) return <Login />
  return (
    <DataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Portfolio />} />
          <Route path="history" element={<History />} />
          <Route path="markets" element={<Markets />} />
          <Route path="notes" element={<Notes />} />
          <Route path="settings" element={<Settings />} />
          <Route path="coin/:symbol" element={<Suspense fallback={<div className="py-20 text-center text-muted">Loading…</div>}><Coin /></Suspense>} />
          <Route path="trade/new" element={<TradeForm />} />
          <Route path="trade/:id" element={<TradeForm />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  )
}
