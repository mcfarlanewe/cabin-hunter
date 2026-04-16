import { useNavigate } from 'react-router-dom'
import { scoreLabel } from '../../lib/scoring.jsx'
import { formatDriveTime } from '../../lib/googleMaps.jsx'
import { useComparison } from '../../App.jsx'

const STATUS_BADGES = {
  watching:   'bg-blue-100 text-blue-800',
  enquired:   'bg-amber-100 text-amber-800',
  visited:    'bg-green-100 text-green-800',
  passed:     'bg-gray-200 text-gray-600',
  offer_made: 'bg-purple-100 text-purple-800',
}

const STATUS_LABELS = {
  watching:   'Watching',
  enquired:   'Enquired',
  visited:    'Visited',
  passed:     'Passed',
  offer_made: 'Offer Made',
}

const REGION_LABELS = {
  blue_mountains:    'Blue Mountains',
  southern_highlands:'Southern Highlands',
  kangaroo_valley:  'Kangaroo Valley',
  hunter_valley:    'Hunter Valley',
  central_coast:    'Central Coast',
  snowy_mountains:  'Snowy Mountains',
  other:            'Other',
}

function formatPrice(price) {
  if (!price) return 'POA'
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(price)
}

/**
 * @param {object}   listing
 * @param {object}   voteResult   — { emoji, label } or null
 * @param {string}   myVote       — 'love'|'like'|'pass'|null
 * @param {boolean}  bothVoted
 */
export default function ListingCard({ listing, voteResult, myVote, bothVoted }) {
  const navigate = useNavigate()
  const { compareIds, toggleCompare } = useComparison()

  const inCompare = compareIds.includes(listing.id)
  const { colorClass } = scoreLabel(listing.score)
  const mainPhoto = listing.photos?.[0]

  function handleCardClick(e) {
    // Don't navigate if clicking on the compare checkbox
    if (e.target.closest('[data-compare]')) return
    navigate(`/listing/${listing.id}`)
  }

  return (
    <div
      className="bg-white rounded-xl border border-stone-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer group"
      onClick={handleCardClick}
    >
      {/* Photo */}
      <div className="relative h-44 bg-stone-100">
        {mainPhoto ? (
          <img
            src={mainPhoto}
            alt={listing.address}
            className="w-full h-full object-cover"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl text-stone-300">
            🏡
          </div>
        )}

        {/* Score badge */}
        {listing.score !== null && listing.score !== undefined && (
          <div className={`absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full ${colorClass}`}>
            {listing.score}/100
          </div>
        )}

        {/* Status badge */}
        <div className={`absolute top-2 left-2 text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGES[listing.status] || ''}`}>
          {STATUS_LABELS[listing.status] || listing.status}
        </div>

        {/* Vote result chip */}
        {bothVoted && voteResult && (
          <div className="absolute bottom-2 left-2 bg-white/90 backdrop-blur-sm text-xs font-medium px-2 py-0.5 rounded-full shadow-sm">
            {voteResult.emoji} {voteResult.label}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4">
        {/* Price */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <p className="text-xl font-bold text-stone-800">{formatPrice(listing.price)}</p>
          {/* My vote indicator */}
          {myVote && !bothVoted && (
            <span className="text-base" title={`Your vote: ${myVote}`}>
              {myVote === 'love' ? '❤️' : myVote === 'like' ? '👍' : '👎'}
            </span>
          )}
          {bothVoted && voteResult && (
            <span className="text-base" title={voteResult.label}>{voteResult.emoji}</span>
          )}
        </div>

        {/* Address */}
        <p className="text-sm text-stone-600 mb-3 line-clamp-2 leading-snug">{listing.address}</p>

        {/* Near water — FIRST CLASS, prominent */}
        {listing.near_water && (
          <div className="flex items-center gap-1 text-blue-600 text-xs font-semibold mb-2">
            <span>💧</span>
            <span>River / Lake</span>
          </div>
        )}

        {/* Tags row */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {listing.bedrooms > 0 && (
            <span className="text-xs bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full">
              🛏 {listing.bedrooms} bed{listing.bedrooms !== 1 ? 's' : ''}
            </span>
          )}
          {listing.fireplace && (
            <span className="text-xs bg-orange-50 text-orange-700 px-2 py-0.5 rounded-full">🔥 Fireplace</span>
          )}
          {listing.wooded && (
            <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full">🌲 Wooded</span>
          )}
          {listing.land_size && (
            <span className="text-xs bg-stone-100 text-stone-600 px-2 py-0.5 rounded-full">
              {listing.land_size}{listing.land_size_unit === 'ha' ? ' ha' : ' sqm'}
            </span>
          )}
        </div>

        {/* Footer row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {listing.drive_time_minutes !== null && listing.drive_time_minutes !== undefined ? (
              <span className="text-xs text-stone-500">
                🚗 {formatDriveTime(listing.drive_time_minutes)}
              </span>
            ) : (
              <span className="text-xs text-stone-400">🚗 —</span>
            )}
            <span className="text-xs text-stone-400">•</span>
            <span className="text-xs text-stone-500">{REGION_LABELS[listing.region] || listing.region}</span>
          </div>

          {/* Compare checkbox */}
          <label
            data-compare
            className="flex items-center gap-1 cursor-pointer"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={inCompare}
              onChange={() => toggleCompare(listing.id)}
              disabled={!inCompare && compareIds.length >= 4}
              className="w-3.5 h-3.5 accent-amber-500"
            />
            <span className="text-xs text-stone-400">Compare</span>
          </label>
        </div>
      </div>
    </div>
  )
}
