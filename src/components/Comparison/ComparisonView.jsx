import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.jsx'
import { useComparison } from '../../App.jsx'
import { scoreLabel } from '../../lib/scoring.jsx'
import { formatDriveTime } from '../../lib/googleMaps.jsx'

function formatPrice(price) {
  if (!price) return 'POA'
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(price)
}

const STATUS_LABELS = {
  watching: 'Watching', enquired: 'Enquired', visited: 'Visited',
  passed: 'Passed', offer_made: 'Offer Made',
}
const REGION_LABELS = {
  blue_mountains: 'Blue Mtns', southern_highlands: 'S. Highlands',
  kangaroo_valley: 'Kang. Valley', hunter_valley: 'Hunter Valley',
  central_coast: 'Central Coast', snowy_mountains: 'Snowy Mtns', other: 'Other',
}

function numVal(v) {
  return typeof v === 'number' ? v : null
}

/**
 * For a set of values across listings, determine which is "best" and "worst".
 * `higherIsBetter` controls direction.
 */
function rankValues(values, higherIsBetter = true) {
  const nums = values.map(numVal).filter((v) => v !== null)
  if (nums.length < 2) return values.map(() => 'neutral')
  const best = higherIsBetter ? Math.max(...nums) : Math.min(...nums)
  const worst = higherIsBetter ? Math.min(...nums) : Math.max(...nums)
  return values.map((v) => {
    const n = numVal(v)
    if (n === null) return 'neutral'
    if (n === best && best !== worst) return 'best'
    if (n === worst && best !== worst) return 'worst'
    return 'neutral'
  })
}

const CELL_STYLES = {
  best:    'bg-green-50 text-green-800 font-semibold',
  worst:   'bg-red-50 text-red-700',
  neutral: '',
}

export default function ComparisonView() {
  const navigate = useNavigate()
  const { compareIds, toggleCompare, removeFromCompare } = useComparison()

  const [listings, setListings] = useState([])
  const [allListings, setAllListings] = useState([])
  const [loading, setLoading] = useState(false)
  const [addId, setAddId] = useState('')

  // Fetch all listings for the add dropdown
  useEffect(() => {
    supabase.from('listings').select('id, address, price').order('created_at', { ascending: false })
      .then(({ data }) => setAllListings(data || []))
  }, [])

  // Fetch full data for compared listings
  useEffect(() => {
    if (compareIds.length === 0) { setListings([]); return }
    setLoading(true)
    supabase
      .from('listings')
      .select('*')
      .in('id', compareIds)
      .then(({ data }) => {
        // Maintain the order from compareIds
        const ordered = compareIds.map((id) => (data || []).find((l) => l.id === id)).filter(Boolean)
        setListings(ordered)
        setLoading(false)
      })
  }, [compareIds])

  const rows = [
    {
      label: 'Photo',
      render: (l) => l.photos?.[0]
        ? <img src={l.photos[0]} alt="" className="w-full h-24 object-cover rounded-lg" onError={(e) => { e.target.style.display = 'none' }} />
        : <div className="w-full h-24 bg-stone-100 rounded-lg flex items-center justify-center text-2xl">🏡</div>,
      rankValues: null,
    },
    {
      label: 'Price',
      value: (l) => l.price,
      display: (l) => formatPrice(l.price),
      rankValues: (ls) => rankValues(ls.map((l) => l.price), false), // lower is better
    },
    {
      label: 'Drive Time',
      value: (l) => l.drive_time_minutes,
      display: (l) => formatDriveTime(l.drive_time_minutes),
      rankValues: (ls) => rankValues(ls.map((l) => l.drive_time_minutes), false),
    },
    {
      label: 'Bedrooms',
      value: (l) => l.bedrooms,
      display: (l) => l.bedrooms ?? '—',
      rankValues: (ls) => rankValues(ls.map((l) => l.bedrooms), true),
    },
    {
      label: 'Fireplace',
      display: (l) => l.fireplace ? '🔥 Yes' : 'No',
      value: (l) => l.fireplace ? 1 : 0,
      rankValues: (ls) => rankValues(ls.map((l) => l.fireplace ? 1 : 0), true),
    },
    {
      label: 'Near Water 💧',
      display: (l) => l.near_water ? '💧 Yes' : 'No',
      value: (l) => l.near_water ? 1 : 0,
      rankValues: (ls) => rankValues(ls.map((l) => l.near_water ? 1 : 0), true),
    },
    {
      label: 'Wooded',
      display: (l) => l.wooded ? '🌲 Yes' : 'No',
      value: (l) => l.wooded ? 1 : 0,
      rankValues: (ls) => rankValues(ls.map((l) => l.wooded ? 1 : 0), true),
    },
    {
      label: 'Land Size',
      value: (l) => {
        if (!l.land_size) return null
        return l.land_size_unit === 'ha' ? l.land_size * 10000 : l.land_size
      },
      display: (l) => l.land_size ? `${l.land_size} ${l.land_size_unit}` : '—',
      rankValues: (ls) => {
        const vals = ls.map((l) => l.land_size
          ? (l.land_size_unit === 'ha' ? l.land_size * 10000 : l.land_size)
          : null
        )
        return rankValues(vals, true)
      },
    },
    {
      label: 'Score',
      value: (l) => l.score,
      display: (l) => {
        const { colorClass } = scoreLabel(l.score)
        return l.score != null
          ? <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${colorClass}`}>{l.score}/100</span>
          : '—'
      },
      rankValues: (ls) => rankValues(ls.map((l) => l.score), true),
    },
    {
      label: 'Region',
      display: (l) => REGION_LABELS[l.region] || l.region,
      rankValues: null,
    },
    {
      label: 'Status',
      display: (l) => STATUS_LABELS[l.status] || l.status,
      rankValues: null,
    },
  ]

  const notInCompare = allListings.filter((l) => !compareIds.includes(l.id))

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-stone-800">Compare Listings</h1>
        <span className="text-sm text-stone-500">{listings.length}/4 selected</span>
      </div>

      {/* Add from dropdown */}
      {compareIds.length < 4 && notInCompare.length > 0 && (
        <div className="flex gap-2 items-center">
          <select
            className="flex-1 text-sm border border-stone-200 rounded-lg px-3 py-2 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
            value={addId}
            onChange={(e) => setAddId(e.target.value)}
          >
            <option value="">Add a listing to compare…</option>
            {notInCompare.map((l) => (
              <option key={l.id} value={l.id}>
                {l.address} {l.price ? `— ${formatPrice(l.price)}` : ''}
              </option>
            ))}
          </select>
          <button
            disabled={!addId}
            onClick={() => { if (addId) { toggleCompare(addId); setAddId(''); } }}
            className="px-4 py-2 text-sm font-medium bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-lg"
          >
            Add
          </button>
        </div>
      )}

      {listings.length === 0 ? (
        <div className="text-center py-24">
          <div className="text-5xl mb-4">📊</div>
          <h2 className="text-lg font-semibold text-stone-700 mb-2">No listings selected</h2>
          <p className="text-stone-400 text-sm max-w-xs mx-auto">
            Tick the "Compare" checkbox on any listing card to add it here. You can compare up to 4 at a time.
          </p>
        </div>
      ) : loading ? (
        <div className="h-64 bg-stone-100 rounded-xl animate-pulse" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 bg-stone-50 border-b border-stone-200 py-3 px-4 text-left text-xs font-semibold text-stone-500 uppercase tracking-wide w-28">
                  Field
                </th>
                {listings.map((l) => (
                  <th key={l.id} className="border-b border-stone-200 py-3 px-4 text-left min-w-[180px]">
                    <div className="font-semibold text-stone-800 text-sm leading-snug">{l.address}</div>
                    <div className="text-amber-700 font-bold text-base">{formatPrice(l.price)}</div>
                    <div className="flex gap-2 mt-1">
                      <button
                        onClick={() => navigate(`/listing/${l.id}`)}
                        className="text-xs text-amber-600 hover:underline"
                      >
                        View →
                      </button>
                      <button
                        onClick={() => removeFromCompare(l.id)}
                        className="text-xs text-stone-400 hover:text-red-500"
                      >
                        Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const ranks = row.rankValues ? row.rankValues(listings) : listings.map(() => 'neutral')
                return (
                  <tr key={row.label} className="hover:bg-stone-50">
                    <td className="sticky left-0 bg-white border-b border-stone-100 py-3 px-4 text-xs font-medium text-stone-500 whitespace-nowrap">
                      {row.label}
                    </td>
                    {listings.map((l, i) => (
                      <td
                        key={l.id}
                        className={`border-b border-stone-100 py-3 px-4 text-sm transition-colors ${CELL_STYLES[ranks[i]]}`}
                      >
                        {row.render ? row.render(l) : row.display(l)}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {listings.length > 0 && (
        <p className="text-xs text-stone-400">
          Green cells indicate the best value in that row. Red cells indicate the weakest.
        </p>
      )}
    </div>
  )
}
