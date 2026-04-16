import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useListings } from '../../hooks/useListings.jsx'
import { getVotes } from '../../lib/storage.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'
import { getVoteResult } from '../../hooks/useVotes.jsx'
import { computeScore } from '../../lib/scoring.jsx'
import ListingCard from './ListingCard.jsx'
import ListingFilters from './ListingFilters.jsx'
import ListingForm from './ListingForm.jsx'

function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
      <div className="h-44 bg-stone-200 animate-pulse" />
      <div className="p-4 space-y-3">
        <div className="h-5 w-24 bg-stone-200 animate-pulse rounded" />
        <div className="h-4 w-48 bg-stone-100 animate-pulse rounded" />
        <div className="flex gap-2">
          <div className="h-5 w-16 bg-stone-100 animate-pulse rounded-full" />
          <div className="h-5 w-16 bg-stone-100 animate-pulse rounded-full" />
        </div>
      </div>
    </div>
  )
}

export default function ListingTracker({ openAddForm: openAddFormProp }) {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  const [filters, setFilters]               = useState({ sortBy: 'created_at' })
  const [showForm, setShowForm]             = useState(false)
  const [prefilledListing, setPrefilledListing] = useState(null)
  const [allVotes, setAllVotes]             = useState({})

  const { listings, loading, error, addListing } = useListings(filters)

  // Load votes map for showing vote chips on cards
  function loadVotes() {
    setAllVotes(getVotes())
  }

  useEffect(() => {
    loadVotes()
    window.addEventListener('cabin_hunter_update', loadVotes)
    return () => window.removeEventListener('cabin_hunter_update', loadVotes)
  }, [])

  // Bookmarklet pre-fill: /add?url=...&price=...&address=...
  useEffect(() => {
    if (openAddFormProp) {
      setPrefilledListing({
        url:     searchParams.get('url')     || '',
        price:   searchParams.get('price')   ? parseInt(searchParams.get('price'), 10) : undefined,
        address: searchParams.get('address') || '',
      })
      setShowForm(true)
    }
  }, [openAddFormProp])

  function handleAddListing(listingData) {
    const { score } = computeScore(listingData, [])
    addListing({ ...listingData, score })
    setShowForm(false)
    setPrefilledListing(null)
  }

  if (error) {
    return <div className="text-center py-16"><p className="text-red-500 text-sm">{error}</p></div>
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-stone-800">Cabin Tracker</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            {loading ? 'Loading…' : `${listings.length} listing${listings.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Listing
        </button>
      </div>

      {/* Filters */}
      <ListingFilters filters={filters} onChange={setFilters} />

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : listings.length === 0 ? (
        <div className="text-center py-24">
          <div className="text-5xl mb-4">🏕️</div>
          <h2 className="text-lg font-semibold text-stone-700 mb-2">No listings yet</h2>
          <p className="text-stone-400 text-sm mb-6 max-w-xs mx-auto">
            Start tracking cabins you've found on Domain or REA, or use the Search tab to discover new ones.
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            Add your first listing
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {listings.map((listing) => {
            const forListing = allVotes[listing.id] || {}
            const myVote     = forListing[user.id] || null
            const allVotesArr = Object.values(forListing).filter(Boolean)
            const bothVoted  = allVotesArr.length >= 2

            // Only reveal combined result once both have voted
            let voteResult = null
            if (bothVoted) {
              const otherVote = Object.entries(forListing).find(([pid]) => pid !== user.id)
              if (otherVote && myVote) {
                voteResult = getVoteResult(myVote, otherVote[1])
              }
            }

            return (
              <ListingCard
                key={listing.id}
                listing={listing}
                myVote={myVote}
                voteResult={voteResult}
                bothVoted={bothVoted}
              />
            )
          })}
        </div>
      )}

      {/* Form modal */}
      {showForm && (
        <ListingForm
          listing={prefilledListing}
          onSave={handleAddListing}
          onClose={() => { setShowForm(false); setPrefilledListing(null) }}
        />
      )}
    </div>
  )
}
