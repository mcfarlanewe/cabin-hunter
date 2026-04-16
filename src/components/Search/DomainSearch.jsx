import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchListings } from '../../lib/domainApi.jsx'
import { useListings } from '../../hooks/useListings.jsx'
import { computeScore } from '../../lib/scoring.jsx'
import { scoreLabel } from '../../lib/scoring.jsx'
import { formatDriveTime } from '../../lib/googleMaps.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'

const REGIONS = [
  { value: 'blue_mountains',    label: 'Blue Mountains' },
  { value: 'southern_highlands', label: 'Southern Highlands' },
  { value: 'kangaroo_valley',   label: 'Kangaroo Valley' },
  { value: 'hunter_valley',     label: 'Hunter Valley' },
  { value: 'central_coast',     label: 'Central Coast' },
  { value: 'snowy_mountains',   label: 'Snowy Mountains' },
]

function formatPrice(price) {
  if (!price) return 'POA'
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(price)
}

const hasDomainKey = !!import.meta.env.VITE_DOMAIN_API_KEY

function ResultCard({ result, onSave, saved }) {
  const { colorClass } = scoreLabel(result._score)
  return (
    <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
      {/* Photo */}
      <div className="h-36 bg-stone-100 overflow-hidden">
        {result.photos?.[0] ? (
          <img
            src={result.photos[0]}
            alt={result.address}
            className="w-full h-full object-cover"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl text-stone-300">🏡</div>
        )}
      </div>

      <div className="p-3">
        <p className="font-bold text-stone-800 text-base">{formatPrice(result.price)}</p>
        <p className="text-xs text-stone-500 line-clamp-2 mb-2">{result.address}</p>

        {result.near_water && (
          <p className="text-xs text-blue-600 font-semibold mb-1">💧 River / Lake</p>
        )}

        <div className="flex flex-wrap gap-1 mb-2">
          {result.bedrooms > 0 && (
            <span className="text-xs bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-full">
              🛏 {result.bedrooms}
            </span>
          )}
          {result.fireplace && (
            <span className="text-xs bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded-full">🔥</span>
          )}
          {result.wooded && (
            <span className="text-xs bg-green-50 text-green-700 px-1.5 py-0.5 rounded-full">🌲</span>
          )}
          {result._score != null && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-semibold ${colorClass}`}>
              {result._score}/100
            </span>
          )}
        </div>

        <div className="flex gap-2">
          {result.url && (
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center text-xs py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg transition-colors"
            >
              View Listing
            </a>
          )}
          <button
            onClick={() => onSave(result)}
            disabled={saved}
            className="flex-1 text-xs py-1.5 bg-amber-500 hover:bg-amber-600 disabled:bg-green-100 disabled:text-green-700 text-white rounded-lg transition-colors font-medium"
          >
            {saved ? '✓ Saved' : 'Save to Tracker'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function DomainSearch() {
  const { addListing } = useListings()
  const navigate = useNavigate()

  const [filters, setFilters] = useState({
    maxPrice: 500000,
    minBedrooms: 1,
    maxBedrooms: 3,
    regions: [],
    keywords: ['cabin', 'cottage', 'bush', 'timber', 'rural retreat'],
    page: 1,
  })
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [savedIds, setSavedIds] = useState(new Set())
  const [keywordInput, setKeywordInput] = useState(filters.keywords.join(', '))

  function toggleRegion(region) {
    setFilters((prev) => ({
      ...prev,
      regions: prev.regions.includes(region)
        ? prev.regions.filter((r) => r !== region)
        : [...prev.regions, region],
    }))
  }

  async function handleSearch(page = 1) {
    setLoading(true)
    setSearched(true)
    try {
      const keywords = keywordInput.split(',').map((k) => k.trim()).filter(Boolean)
      const data = await searchListings({ ...filters, keywords, page })
      // Compute a preview score for each result
      const withScores = data.map((r) => {
        const { score } = computeScore(r, [])
        return { ...r, _score: score }
      })
      if (page === 1) setResults(withScores)
      else setResults((prev) => [...prev, ...withScores])
      setFilters((prev) => ({ ...prev, page }))
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(result) {
    try {
      await addListing({
        address: result.address || '',
        price: result.price || null,
        url: result.url || null,
        photos: result.photos || [],
        bedrooms: result.bedrooms || 0,
        land_size: result.land_size || null,
        land_size_unit: result.land_size_unit || 'sqm',
        fireplace: result.fireplace || false,
        near_water: result.near_water || false,
        wooded: result.wooded || false,
        region: result.region || 'other',
        status: 'watching',
        domain_listing_id: result.domain_listing_id || null,
        score: result._score || null,
      })
      setSavedIds((prev) => new Set([...prev, result.domain_listing_id || result.url || result.address]))
    } catch (err) {
      alert('Failed to save: ' + err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-stone-800">Domain Search</h1>
        <p className="text-sm text-stone-500 mt-0.5">Search for cabins via the Domain API</p>
      </div>

      {/* API key notice */}
      {!hasDomainKey && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          <strong>Domain API key not configured.</strong> Set <code className="font-mono bg-amber-100 px-1 rounded">VITE_DOMAIN_API_KEY</code> in your <code className="font-mono bg-amber-100 px-1 rounded">.env</code> file.
          Get your key at{' '}
          <a href="https://developer.domain.com.au/" target="_blank" rel="noopener noreferrer" className="underline font-medium">
            developer.domain.com.au
          </a>
          {' '}(requires approval).
        </div>
      )}

      {/* Search filters */}
      <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Max Price</label>
            <select
              className="w-full text-sm border border-stone-200 rounded-lg px-2.5 py-2 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
              value={filters.maxPrice}
              onChange={(e) => setFilters((p) => ({ ...p, maxPrice: Number(e.target.value) }))}
            >
              <option value={300000}>$300,000</option>
              <option value={400000}>$400,000</option>
              <option value={450000}>$450,000</option>
              <option value={500000}>$500,000</option>
              <option value={550000}>$550,000</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Min Beds</label>
            <select
              className="w-full text-sm border border-stone-200 rounded-lg px-2.5 py-2 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
              value={filters.minBedrooms}
              onChange={(e) => setFilters((p) => ({ ...p, minBedrooms: Number(e.target.value) }))}
            >
              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}+</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Max Beds</label>
            <select
              className="w-full text-sm border border-stone-200 rounded-lg px-2.5 py-2 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
              value={filters.maxBedrooms}
              onChange={(e) => setFilters((p) => ({ ...p, maxBedrooms: Number(e.target.value) }))}
            >
              {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1">Keywords</label>
            <input
              type="text"
              className="w-full text-sm border border-stone-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400"
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="cabin, cottage, bush..."
            />
          </div>
        </div>

        {/* Regions */}
        <div>
          <label className="block text-xs font-medium text-stone-600 mb-2">Regions</label>
          <div className="flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <button
                key={r.value}
                onClick={() => toggleRegion(r.value)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  filters.regions.includes(r.value)
                    ? 'bg-amber-500 border-amber-500 text-white'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-amber-300'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => handleSearch(1)}
          disabled={loading || !hasDomainKey}
          className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-semibold text-sm rounded-lg transition-colors"
        >
          {loading ? 'Searching…' : 'Search Domain'}
        </button>
      </div>

      {/* Results */}
      {searched && !loading && results.length === 0 && (
        <div className="text-center py-12">
          <div className="text-3xl mb-3">🔍</div>
          <p className="text-stone-500 text-sm">No listings found. Try adjusting your filters or regions.</p>
        </div>
      )}

      {results.length > 0 && (
        <>
          <p className="text-sm text-stone-500">{results.length} result{results.length !== 1 ? 's' : ''}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {results.map((result, i) => {
              const savedKey = result.domain_listing_id || result.url || result.address
              return (
                <ResultCard
                  key={`${savedKey}-${i}`}
                  result={result}
                  onSave={handleSave}
                  saved={savedIds.has(savedKey)}
                />
              )
            })}
          </div>

          {/* Load more */}
          <div className="text-center">
            <button
              onClick={() => handleSearch(filters.page + 1)}
              disabled={loading}
              className="px-6 py-2.5 text-sm font-medium bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-700 rounded-lg transition-colors"
            >
              {loading ? 'Loading…' : 'Load More'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
