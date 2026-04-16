import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useListings } from '../../hooks/useListings.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'
import { supabase } from '../../lib/supabase.jsx'
import { computeScore } from '../../lib/scoring.jsx'
import ListingCard from './ListingCard.jsx'
import ListingFilters from './ListingFilters.jsx'
import ListingForm from './ListingForm.jsx'
import { getVoteResult } from '../../hooks/useVotes.jsx'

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

  const [filters, setFilters] = useState({ sortBy: 'created_at' })
  const [showForm, setShowForm] = useState(false)
  const [myVotes, setMyVotes] = useState({}) // listingId -> vote string
  const [voteCounts, setVoteCounts] = useState({}) // listingId -> count

  const { listings, loading, error, addListing } = useListings(filters)

  // Handle bookmarklet pre-fill: /add?url=...&price=...&address=...
  const [prefilledListing, setPrefilledListing] = useState(null)
  useEffect(() => {
    if (openAddFormProp) {
      const url = searchParams.get('url') || ''
      const price = searchParams.get('price') || ''
      const address = searchParams.get('address') || ''
      setPrefilledListing({ url, price: price ? parseInt(price, 10) : undefined, address })
      setShowForm(true)
    }
  }, [openAddFormProp])

  // Fetch all of our own votes in one query
  useEffect(() => {
    if (!user || listings.length === 0) return

    async function fetchMyVotes() {
      const listingIds = listings.map((l) => l.id)
      const { data } = await supabase
        .from('votes')
        .select('listing_id, vote')
        .eq('user_id', user.id)
        .in('listing_id', listingIds)

      const map = {}
      ;(data || []).forEach((v) => { map[v.listing_id] = v.vote })
      setMyVotes(map)
    }

    async function fetchVoteCounts() {
      // We can only count our own rows via RLS, so we use the RPC if available.
      // Fallback: mark "bothVoted" as false (conservative).
      try {
        const { data } = await supabase.rpc('get_all_vote_counts')
        if (data) {
          const map = {}
          data.forEach((row) => { map[row.listing_id] = row.vote_count })
          setVoteCounts(map)
        }
      } catch {
        // RPC not available — leave voteCounts empty
      }
    }

    fetchMyVotes()
    fetchVoteCounts()
  }, [listings, user])

  async function handleAddListing(listingData) {
    const { score } = computeScore(listingData, [])
    await addListing({ ...listingData, score })
    setShowForm(false)
    setPrefilledListing(null)
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <p className="text-red-500 text-sm">{error}</p>
      </div>
    )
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
            const myVote = myVotes[listing.id] || null
            const count = voteCounts[listing.id] || 0
            const bothVoted = count >= 2
            // We don't know the partner's vote here (RLS-protected), so we can only
            // show voteResult if the listing score includes the both-love bonus,
            // which signals both voted love. Otherwise show a generic chip via
            // the VoteButtons in detail view.
            const voteResult = null // Full reveal is in ListingDetail / VoteButtons
            return (
              <ListingCard
                key={listing.id}
                listing={listing}
                myVote={myVote}
                voteResult={voteResult}
                bothVoted={false}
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
