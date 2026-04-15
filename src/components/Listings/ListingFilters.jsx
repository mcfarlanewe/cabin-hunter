const REGIONS = [
  { value: '', label: 'All Regions' },
  { value: 'blue_mountains',    label: 'Blue Mountains' },
  { value: 'southern_highlands', label: 'Southern Highlands' },
  { value: 'kangaroo_valley',   label: 'Kangaroo Valley' },
  { value: 'hunter_valley',     label: 'Hunter Valley' },
  { value: 'central_coast',     label: 'Central Coast' },
  { value: 'snowy_mountains',   label: 'Snowy Mountains' },
  { value: 'other',             label: 'Other' },
]

const STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'watching',   label: 'Watching' },
  { value: 'enquired',   label: 'Enquired' },
  { value: 'visited',    label: 'Visited' },
  { value: 'offer_made', label: 'Offer Made' },
  { value: 'passed',     label: 'Passed' },
]

const SORT_OPTIONS = [
  { value: 'created_at',       label: 'Recently Added' },
  { value: 'score',            label: 'Score (High → Low)' },
  { value: 'price',            label: 'Price (Low → High)' },
  { value: 'drive_time_minutes', label: 'Drive Time (Short → Long)' },
]

const selectClass =
  'text-sm border border-stone-200 rounded-lg px-2.5 py-1.5 bg-white text-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-400'

export default function ListingFilters({ filters, onChange }) {
  function set(key, value) {
    onChange({ ...filters, [key]: value })
  }

  function clearAll() {
    onChange({ sortBy: 'created_at' })
  }

  const hasActiveFilters =
    filters.status || filters.region || filters.nearWater ||
    filters.minBeds || filters.maxPrice || filters.maxDriveTime

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-3 flex flex-wrap gap-2 items-center">
      {/* Status */}
      <select className={selectClass} value={filters.status || ''} onChange={(e) => set('status', e.target.value || undefined)}>
        {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>

      {/* Region */}
      <select className={selectClass} value={filters.region || ''} onChange={(e) => set('region', e.target.value || undefined)}>
        {REGIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
      </select>

      {/* Near water */}
      <select
        className={selectClass}
        value={filters.nearWater === true ? 'yes' : filters.nearWater === false ? 'no' : ''}
        onChange={(e) => {
          const v = e.target.value
          set('nearWater', v === 'yes' ? true : v === 'no' ? false : undefined)
        }}
      >
        <option value="">Water: Any</option>
        <option value="yes">💧 Near Water</option>
        <option value="no">No Water</option>
      </select>

      {/* Min beds */}
      <select className={selectClass} value={filters.minBeds || ''} onChange={(e) => set('minBeds', e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Any Beds</option>
        <option value="1">1+ beds</option>
        <option value="2">2+ beds</option>
        <option value="3">3+ beds</option>
      </select>

      {/* Max price */}
      <select className={selectClass} value={filters.maxPrice || ''} onChange={(e) => set('maxPrice', e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Any Price</option>
        <option value="300000">Under $300k</option>
        <option value="400000">Under $400k</option>
        <option value="450000">Under $450k</option>
        <option value="500000">Under $500k</option>
      </select>

      {/* Max drive time */}
      <select className={selectClass} value={filters.maxDriveTime || ''} onChange={(e) => set('maxDriveTime', e.target.value ? Number(e.target.value) : undefined)}>
        <option value="">Any Drive Time</option>
        <option value="60">Under 1hr</option>
        <option value="90">Under 1.5hr</option>
        <option value="120">Under 2hr</option>
        <option value="150">Under 2.5hr</option>
      </select>

      {/* Sort */}
      <select className={selectClass} value={filters.sortBy || 'created_at'} onChange={(e) => set('sortBy', e.target.value)}>
        {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>

      {/* Clear */}
      {hasActiveFilters && (
        <button
          onClick={clearAll}
          className="text-xs text-stone-500 hover:text-stone-800 px-2.5 py-1.5 rounded-lg border border-stone-200 hover:border-stone-300 transition-colors"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
