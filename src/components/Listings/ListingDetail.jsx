import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.jsx'
import { computeScore, scoreLabel } from '../../lib/scoring.jsx'
import { formatDriveTime } from '../../lib/googleMaps.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'
import NotesList from './NotesList.jsx'
import VoteButtons from '../Voting/VoteButtons.jsx'
import DueDiligenceChecklist from '../Checklist/DueDiligenceChecklist.jsx'
import ListingForm from './ListingForm.jsx'

const STATUS_BADGES = {
  watching:   'bg-blue-100 text-blue-800',
  enquired:   'bg-amber-100 text-amber-800',
  visited:    'bg-green-100 text-green-800',
  passed:     'bg-gray-200 text-gray-600',
  offer_made: 'bg-purple-100 text-purple-800',
}
const STATUS_LABELS = {
  watching: 'Watching', enquired: 'Enquired', visited: 'Visited',
  passed: 'Passed', offer_made: 'Offer Made',
}
const REGION_LABELS = {
  blue_mountains: 'Blue Mountains', southern_highlands: 'Southern Highlands',
  kangaroo_valley: 'Kangaroo Valley', hunter_valley: 'Hunter Valley',
  central_coast: 'Central Coast', snowy_mountains: 'Snowy Mountains', other: 'Other',
}

function formatPrice(price) {
  if (!price) return 'POA'
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(price)
}

export default function ListingDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [listing, setListing] = useState(null)
  const [votes, setVotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [photoIdx, setPhotoIdx] = useState(0)
  const [showEditForm, setShowEditForm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  async function fetchListing() {
    const { data: listingData } = await supabase
      .from('listings')
      .select('*')
      .eq('id', id)
      .single()

    const { data: votesData } = await supabase
      .from('votes')
      .select('*')
      .eq('listing_id', id)

    setListing(listingData)
    setVotes(votesData || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchListing()
  }, [id])

  async function handleUpdate(updates) {
    const { score } = computeScore({ ...listing, ...updates }, votes)
    const { data, error } = await supabase
      .from('listings')
      .update({ ...updates, score })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    setListing(data)
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      const { error } = await supabase.from('listings').delete().eq('id', id)
      if (error) throw error
      navigate('/')
    } catch (err) {
      alert('Delete failed: ' + err.message)
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-64 bg-stone-200 rounded-xl animate-pulse" />
        <div className="h-8 w-48 bg-stone-200 rounded-lg animate-pulse" />
        <div className="h-4 w-32 bg-stone-100 rounded animate-pulse" />
      </div>
    )
  }

  if (!listing) {
    return (
      <div className="text-center py-16">
        <p className="text-stone-500">Listing not found.</p>
        <button onClick={() => navigate('/')} className="mt-4 text-amber-600 hover:underline text-sm">
          Back to tracker
        </button>
      </div>
    )
  }

  const { score, breakdown } = computeScore(listing, votes)
  const { colorClass } = scoreLabel(score)
  const photos = listing.photos || []
  const canEdit = listing.added_by === user?.id

  const breakdownItems = [
    { label: 'Drive time', value: breakdown.driveTime, max: 10 },
    { label: 'Bedrooms', value: breakdown.bedrooms, max: 20 },
    { label: 'Fireplace', value: breakdown.fireplace, max: 15 },
    { label: 'Wooded setting', value: breakdown.wooded, max: 15 },
    { label: 'Near water', value: breakdown.nearWater, max: 15 },
    { label: 'Price', value: breakdown.price, max: 15 },
    { label: 'Both love bonus', value: breakdown.bothLoveBonus, max: 10 },
  ]

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back
      </button>

      {/* Photo carousel */}
      {photos.length > 0 ? (
        <div className="relative rounded-xl overflow-hidden bg-stone-100">
          <img
            src={photos[photoIdx]}
            alt={listing.address}
            className="w-full h-72 md:h-96 object-cover"
            onError={(e) => { e.target.src = '' }}
          />
          {photos.length > 1 && (
            <>
              <button
                onClick={() => setPhotoIdx((i) => (i - 1 + photos.length) % photos.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 hover:bg-black/60 text-white rounded-full p-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1">
                {photos.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setPhotoIdx(i)}
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${i === photoIdx ? 'bg-white' : 'bg-white/40'}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="h-64 rounded-xl bg-stone-100 flex items-center justify-center text-5xl text-stone-300">
          🏡
        </div>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: main info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Header */}
          <div>
            <div className="flex flex-wrap items-start gap-2 mb-2">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGES[listing.status] || ''}`}>
                {STATUS_LABELS[listing.status] || listing.status}
              </span>
              <span className="text-xs text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">
                {REGION_LABELS[listing.region] || listing.region}
              </span>
              {listing.near_water && (
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                  💧 River / Lake
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-stone-800">{listing.address}</h1>
            <p className="text-3xl font-bold text-amber-700 mt-1">{formatPrice(listing.price)}</p>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Stat icon="🛏" label="Bedrooms" value={listing.bedrooms ?? '—'} />
            <Stat icon="🚗" label="Drive from Sydney" value={formatDriveTime(listing.drive_time_minutes)} />
            <Stat
              icon="📐"
              label="Land Size"
              value={listing.land_size ? `${listing.land_size} ${listing.land_size_unit}` : '—'}
            />
            <Stat icon="🔥" label="Fireplace" value={listing.fireplace ? 'Yes' : 'No'} />
            <Stat icon="🌲" label="Wooded" value={listing.wooded ? 'Yes' : 'No'} />
            <Stat icon="💧" label="Near Water" value={listing.near_water ? 'Yes' : 'No'} primary={listing.near_water} />
          </div>

          {/* External link */}
          {listing.url && (
            <a
              href={listing.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-amber-700 hover:text-amber-900 underline-offset-2 hover:underline"
            >
              View on {listing.url.includes('domain') ? 'Domain' : 'listing site'}
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          )}

          {/* Score breakdown */}
          <div className="bg-stone-50 rounded-xl p-4 border border-stone-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-stone-700">Score Breakdown</h3>
              <span className={`text-sm font-bold px-2.5 py-1 rounded-full ${colorClass}`}>{score}/100</span>
            </div>
            <div className="space-y-2">
              {breakdownItems.map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <div className="w-32 text-xs text-stone-500 shrink-0">{item.label}</div>
                  <div className="flex-1 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${item.value > 0 ? 'bg-amber-400' : 'bg-stone-200'}`}
                      style={{ width: item.max > 0 ? `${(item.value / item.max) * 100}%` : '0%' }}
                    />
                  </div>
                  <div className="text-xs text-stone-600 w-12 text-right">{item.value}/{item.max}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="bg-white rounded-xl border border-stone-200 p-4">
            <NotesList listingId={listing.id} />
          </div>
        </div>

        {/* Right: voting + checklist + actions */}
        <div className="space-y-4">
          {/* Voting */}
          <div className="bg-white rounded-xl border border-stone-200 p-4">
            <VoteButtons listingId={listing.id} />
          </div>

          {/* Due diligence */}
          <div className="bg-white rounded-xl border border-stone-200 p-4">
            <DueDiligenceChecklist listingId={listing.id} />
          </div>

          {/* Actions */}
          {canEdit && (
            <div className="flex flex-col gap-2">
              <button
                onClick={() => setShowEditForm(true)}
                className="w-full py-2.5 text-sm font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg transition-colors"
              >
                Edit Listing
              </button>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="w-full py-2.5 text-sm font-medium bg-red-50 hover:bg-red-100 text-red-700 rounded-lg transition-colors"
              >
                Delete Listing
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Edit form */}
      {showEditForm && (
        <ListingForm
          listing={listing}
          onSave={handleUpdate}
          onClose={() => setShowEditForm(false)}
        />
      )}

      {/* Delete confirm */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl">
            <h3 className="text-lg font-semibold text-stone-800 mb-2">Delete this listing?</h3>
            <p className="text-sm text-stone-500 mb-5">
              This will permanently delete the listing, all notes, votes, and checklist data. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 text-sm font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 py-2.5 text-sm font-medium bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white rounded-lg"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ icon, label, value, primary }) {
  return (
    <div className={`rounded-xl p-3 border ${primary ? 'bg-blue-50 border-blue-100' : 'bg-stone-50 border-stone-100'}`}>
      <div className="text-base mb-0.5">{icon}</div>
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`text-sm font-semibold ${primary ? 'text-blue-800' : 'text-stone-800'}`}>{value}</div>
    </div>
  )
}
