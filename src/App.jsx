import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { createContext, useContext, useState } from 'react'
import { AuthProvider } from './hooks/useAuth.jsx'
import Header from './components/Layout/Header.jsx'
import ListingTracker from './components/Listings/ListingTracker.jsx'
import ListingDetail from './components/Listings/ListingDetail.jsx'
import DomainSearch from './components/Search/DomainSearch.jsx'
import MapView from './components/Map/MapView.jsx'
import ComparisonView from './components/Comparison/ComparisonView.jsx'

// ── Comparison Context ────────────────────────────────────────────────────────
// Tracks which listings (up to 4) are selected for comparison.
export const ComparisonContext = createContext(null)

export function ComparisonProvider({ children }) {
  const [compareIds, setCompareIds] = useState([])

  function toggleCompare(id) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 4)  return prev
      return [...prev, id]
    })
  }

  function removeFromCompare(id) {
    setCompareIds((prev) => prev.filter((x) => x !== id))
  }

  function clearCompare() { setCompareIds([]) }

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

// ── App layout ────────────────────────────────────────────────────────────────
function Layout({ children }) {
  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-6 max-w-7xl">
        {children}
      </main>
    </div>
  )
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ComparisonProvider>
          <Routes>
            <Route path="/" element={<Layout><ListingTracker /></Layout>} />
            <Route path="/listing/:id" element={<Layout><ListingDetail /></Layout>} />
            <Route path="/search" element={<Layout><DomainSearch /></Layout>} />
            <Route path="/map" element={<Layout><MapView /></Layout>} />
            <Route path="/compare" element={<Layout><ComparisonView /></Layout>} />
            {/* Bookmarklet pre-fill route */}
            <Route path="/add" element={<Layout><ListingTracker openAddForm /></Layout>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ComparisonProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
