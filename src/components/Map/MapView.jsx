import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase.jsx'
import { scoreLabel } from '../../lib/scoring.jsx'
import { formatDriveTime } from '../../lib/googleMaps.jsx'

// Fix Leaflet default icon paths when bundled with Vite
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const SYDNEY_CBD = [-33.8688, 151.2093]
// Approximate radius in metres for a ~2hr drive (~150km by road)
const TWO_HOUR_RADIUS_M = 150000

const STATUS_COLOURS = {
  watching:   '#3b82f6', // blue
  enquired:   '#f59e0b', // amber
  visited:    '#22c55e', // green
  passed:     '#9ca3af', // gray
  offer_made: '#a855f7', // purple
}

function makeIcon(colour) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="24" height="36">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 24 12 24S24 21 24 12C24 5.37 18.63 0 12 0z" fill="${colour}" stroke="white" stroke-width="1.5"/>
    <circle cx="12" cy="12" r="5" fill="white"/>
  </svg>`
  return L.divIcon({
    html: svg,
    className: '',
    iconSize: [24, 36],
    iconAnchor: [12, 36],
    popupAnchor: [0, -36],
  })
}

// Geocoding: for listings without coords we use a simple bounding-box lookup by region.
// A production app would call the Google Geocoding API per listing.
const REGION_DEFAULT_COORDS = {
  blue_mountains:    [-33.7200, 150.3100],
  southern_highlands: [-34.4800, 150.4200],
  kangaroo_valley:   [-34.7370, 150.5100],
  hunter_valley:     [-32.8200, 151.2100],
  central_coast:     [-33.4500, 151.3400],
  snowy_mountains:   [-36.4100, 148.6600],
  other:             [-33.8688, 151.2093],
}

// Try to derive rough coords from address (NSW only, very approximate).
// If address contains a known suburb, use a hardcoded lookup.
const SUBURB_COORDS = {
  katoomba: [-33.7121, 150.3115], leura: [-33.7226, 150.3370],
  blackheath: [-33.6414, 150.2870], bowral: [-34.4790, 150.4153],
  bundanoon: [-34.6580, 150.2943], 'kangaroo valley': [-34.7376, 150.5103],
  pokolbin: [-32.7860, 151.2710], 'pearl beach': [-33.5423, 151.3124],
  jindabyne: [-36.4151, 148.6251], mittagong: [-34.4528, 150.4455],
  robertson: [-34.5836, 150.5880], berry: [-34.7750, 150.6953],
  cessnock: [-32.8314, 151.3563], 'hunter valley': [-32.8200, 151.2100],
}

function getCoords(listing) {
  const addr = (listing.address || '').toLowerCase()
  for (const [suburb, coords] of Object.entries(SUBURB_COORDS)) {
    if (addr.includes(suburb)) return coords
  }
  return REGION_DEFAULT_COORDS[listing.region] || REGION_DEFAULT_COORDS.other
}

function formatPrice(price) {
  if (!price) return 'POA'
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(price)
}

function Legend({ colourMode }) {
  const entries = colourMode === 'status'
    ? Object.entries(STATUS_COLOURS).map(([k, v]) => ({
        label: k.charAt(0).toUpperCase() + k.slice(1).replace('_', ' '),
        colour: v,
      }))
    : [
        { label: '80+ (Great)', colour: '#22c55e' },
        { label: '60-79 (OK)', colour: '#f59e0b' },
        { label: '<60 (Weak)', colour: '#ef4444' },
        { label: 'No score', colour: '#9ca3af' },
      ]

  return (
    <div className="absolute bottom-4 right-4 z-[1000] bg-white rounded-xl shadow-md p-3 text-xs space-y-1.5">
      {entries.map((e) => (
        <div key={e.label} className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full inline-block shrink-0" style={{ background: e.colour }} />
          <span className="text-stone-600">{e.label}</span>
        </div>
      ))}
    </div>
  )
}

export default function MapView() {
  const navigate = useNavigate()
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [colourMode, setColourMode] = useState('status') // 'status' | 'score'

  useEffect(() => {
    supabase
      .from('listings')
      .select('*')
      .then(({ data }) => {
        setListings(data || [])
        setLoading(false)
      })
  }, [])

  function getMarkerColour(listing) {
    if (colourMode === 'status') {
      return STATUS_COLOURS[listing.status] || '#9ca3af'
    }
    // score mode
    if (listing.score === null || listing.score === undefined) return '#9ca3af'
    if (listing.score >= 80) return '#22c55e'
    if (listing.score >= 60) return '#f59e0b'
    return '#ef4444'
  }

  if (loading) {
    return (
      <div className="h-[600px] bg-stone-100 rounded-xl flex items-center justify-center animate-pulse">
        <span className="text-stone-400">Loading map…</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-stone-800">Map View</h1>
        <div className="flex items-center gap-2">
          <span className="text-xs text-stone-500">Colour by:</span>
          <button
            onClick={() => setColourMode('status')}
            className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
              colourMode === 'status' ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Status
          </button>
          <button
            onClick={() => setColourMode('score')}
            className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
              colourMode === 'score' ? 'bg-amber-500 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            Score
          </button>
        </div>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-stone-200" style={{ height: '600px' }}>
        <MapContainer
          center={SYDNEY_CBD}
          zoom={8}
          style={{ width: '100%', height: '100%' }}
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* ~2hr drive radius circle */}
          <Circle
            center={SYDNEY_CBD}
            radius={TWO_HOUR_RADIUS_M}
            pathOptions={{ color: '#f59e0b', fillColor: '#fef3c7', fillOpacity: 0.08, weight: 1.5, dashArray: '6 4' }}
          />

          {/* Sydney CBD marker */}
          <Marker
            position={SYDNEY_CBD}
            icon={L.divIcon({
              html: '<div style="background:#1e293b;color:white;font-size:10px;padding:2px 6px;border-radius:4px;white-space:nowrap;font-weight:600">Sydney CBD</div>',
              className: '',
              iconAnchor: [36, 10],
            })}
          />

          {/* Listing markers */}
          {listings.map((listing) => {
            const coords = getCoords(listing)
            const colour = getMarkerColour(listing)
            const { colorClass } = scoreLabel(listing.score)

            return (
              <Marker
                key={listing.id}
                position={coords}
                icon={makeIcon(colour)}
              >
                <Popup maxWidth={260}>
                  <div className="text-sm">
                    {listing.photos?.[0] && (
                      <img
                        src={listing.photos[0]}
                        alt=""
                        className="w-full h-28 object-cover rounded mb-2"
                        onError={(e) => { e.target.style.display = 'none' }}
                      />
                    )}
                    <p className="font-semibold text-stone-800 leading-snug mb-1">{listing.address}</p>
                    <p className="text-amber-700 font-bold text-base">{formatPrice(listing.price)}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-stone-500">
                      {listing.drive_time_minutes && <span>🚗 {formatDriveTime(listing.drive_time_minutes)}</span>}
                      {listing.score != null && (
                        <span className={`px-1.5 py-0.5 rounded-full font-semibold ${colorClass}`}>
                          {listing.score}/100
                        </span>
                      )}
                      {listing.near_water && <span className="text-blue-600">💧</span>}
                    </div>
                    <button
                      onClick={() => navigate(`/listing/${listing.id}`)}
                      className="mt-2 w-full py-1 text-xs font-medium bg-amber-500 hover:bg-amber-600 text-white rounded"
                    >
                      View Detail →
                    </button>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        <Legend colourMode={colourMode} />
      </div>

      <p className="text-xs text-stone-400">
        The dashed circle represents an approximate 2-hour drive radius from Sydney CBD (~150km as the crow flies).
        Actual drive times will vary. Marker positions are approximate — based on suburb name matching.
      </p>
    </div>
  )
}
