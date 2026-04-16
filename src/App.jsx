import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { createContext, useContext, useState } from 'react'
import { AuthProvider, useAuth } from './hooks/useAuth.jsx'
import LoginForm from './components/Auth/LoginForm.jsx'
import Header from './components/Layout/Header.jsx'
import ListingTracker from './components/Listings/ListingTracker.jsx'
import ListingDetail from './components/Listings/ListingDetail.jsx'
import DomainSearch from './components/Search/DomainSearch.jsx'
import MapView from './components/Map/MapView.jsx'
import ComparisonView from './components/Comparison/ComparisonView.jsx'

// ── Comparison Context ────────────────────────────────────────
// Tracks which listings (up to 4) are selected for comparison.
export const ComparisonContext = createContext(null)

export function ComparisonProvider({ children }) {
  const [compareIds, setCompareIds] = useState([])

  function toggleCompare(id) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 4) return prev  // max 4
      return [...prev, id]
    })
  }

  function removeFromCompare(id) {
    setCompareIds((prev) => prev.filter((x) => x !== id))
  }

  function clearCompare() {
    setCompareIds([])
  }

  return (
    <ComparisonContext.Provider value={{ compareIds, toggleCompare, removeFromCompare, clearCompare }}>
      {children}
    </ComparisonContext.Provider>
  )
}

export function useComparison() {
  const ctx = useContext(ComparisonContext)
  if (!ctx) throw new Error('useComparison must be used within ComparisonProvider')
  return ctx
}

// ── Protected Route ───────────────────────────────────────────
function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-stone-50">
        <div className="text-stone-400 text-lg animate-pulse">Loading...</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return children
}

// ── Authenticated Layout ──────────────────────────────────────
function AuthenticatedLayout({ children }) {
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl">
        {children}
      </main>
    </div>
  )
}

// ── App ───────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ComparisonProvider>
          <Routes>
            <Route path="/login" element={<LoginForm />} />

            <Route
              path="/"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <ListingTracker />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            <Route
              path="/listing/:id"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <ListingDetail />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            <Route
              path="/search"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <DomainSearch />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            <Route
              path="/map"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <MapView />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            <Route
              path="/compare"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <ComparisonView />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            {/* /add route: pre-fill form from bookmarklet query params */}
            <Route
              path="/add"
              element={
                <RequireAuth>
                  <AuthenticatedLayout>
                    <ListingTracker openAddForm />
                  </AuthenticatedLayout>
                </RequireAuth>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ComparisonProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
