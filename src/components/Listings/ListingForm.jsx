import { useState, useEffect } from 'react'
import { getDriveTime } from '../../lib/googleMaps.jsx'
import { parseListingUrl } from '../../lib/urlParser.jsx'

const REGIONS = [
  { value: 'blue_mountains',     label: 'Blue Mountains' },
  { value: 'southern_highlands', label: 'Southern Highlands' },
  { value: 'kangaroo_valley',    label: 'Kangaroo Valley' },
  { value: 'hunter_valley',      label: 'Hunter Valley' },
  { value: 'central_coast',      label: 'Central Coast' },
  { value: 'snowy_mountains',    label: 'Snowy Mountains' },
  { value: 'other',              label: 'Other' },
]

const STATUSES = [
  { value: 'watching',   label: 'Watching' },
  { value: 'enquired',   label: 'Enquired' },
  { value: 'visited',    label: 'Visited' },
  { value: 'offer_made', label: 'Offer Made' },
  { value: 'passed',     label: 'Passed' },
]

const EMPTY_FORM = {
  address: '',
  price: '',
  url: '',
  bedrooms: '',
  land_size: '',
  land_size_unit: 'sqm',
  fireplace: false,
  near_water: false,
  wooded: false,
  region: 'other',
  status: 'watching',
  drive_time_minutes: '',
  photos: '', // newline-separated URLs
}

function formToListing(form) {
  return {
    address: form.address.trim(),
    price: form.price ? parseInt(form.price, 10) : null,
    url: form.url.trim() || null,
    bedrooms: form.bedrooms !== '' ? parseInt(form.bedrooms, 10) : 0,
    land_size: form.land_size ? parseFloat(form.land_size) : null,
    land_size_unit: form.land_size_unit,
    fireplace: form.fireplace,
    near_water: form.near_water,
    wooded: form.wooded,
    region: form.region,
    status: form.status,
    drive_time_minutes: form.drive_time_minutes !== '' ? parseInt(form.drive_time_minutes, 10) : null,
    photos: form.photos
      ? form.photos.split('\n').map((u) => u.trim()).filter(Boolean)
      : [],
  }
}

function listingToForm(listing) {
  return {
    address: listing.address || '',
    price: listing.price != null ? String(listing.price) : '',
    url: listing.url || '',
    bedrooms: listing.bedrooms != null ? String(listing.bedrooms) : '',
    land_size: listing.land_size != null ? String(listing.land_size) : '',
    land_size_unit: listing.land_size_unit || 'sqm',
    fireplace: listing.fireplace || false,
    near_water: listing.near_water || false,
    wooded: listing.wooded || false,
    region: listing.region || 'other',
    status: listing.status || 'watching',
    drive_time_minutes: listing.drive_time_minutes != null ? String(listing.drive_time_minutes) : '',
    photos: (listing.photos || []).join('\n'),
  }
}

const inputClass =
  'w-full px-3 py-2 rounded-lg border border-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent text-stone-800 text-sm bg-white'
const labelClass = 'block text-xs font-medium text-stone-600 mb-1'

export default function ListingForm({ listing, onSave, onClose }) {
  const isEdit = !!listing?.id
  const [form, setForm] = useState(listing ? listingToForm(listing) : EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [fetchingDrive, setFetchingDrive] = useState(false)
  const [parsingUrl, setParsingUrl] = useState(false)
  const [errors, setErrors] = useState({})
  const [priceWarning, setPriceWarning] = useState('')

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }))
  }

  // Price validation on change
  useEffect(() => {
    const p = parseInt(form.price, 10)
    if (!form.price) { setPriceWarning(''); return }
    if (p > 600000) setPriceWarning('Price exceeds hard limit of $600,000.')
    else if (p > 500000) setPriceWarning('Price is over $500k budget — score will be reduced.')
    else setPriceWarning('')
  }, [form.price])

  async function handleFetchDriveTime() {
    if (!form.address) return
    setFetchingDrive(true)
    try {
      const mins = await getDriveTime(form.address)
      if (mins !== null) set('drive_time_minutes', String(mins))
      else alert('Could not calculate drive time. Check your Google Maps API key and address.')
    } finally {
      setFetchingDrive(false)
    }
  }

  async function handleParseUrl() {
    if (!form.url) return
    setParsingUrl(true)
    try {
      const parsed = await parseListingUrl(form.url)
      if (parsed) {
        setForm((prev) => ({
          ...prev,
          address: parsed.address || prev.address,
          price: parsed.price ? String(parsed.price) : prev.price,
          bedrooms: parsed.bedrooms != null ? String(parsed.bedrooms) : prev.bedrooms,
          land_size: parsed.land_size != null ? String(parsed.land_size) : prev.land_size,
          land_size_unit: parsed.land_size_unit || prev.land_size_unit,
          fireplace: parsed.fireplace ?? prev.fireplace,
          near_water: parsed.near_water ?? prev.near_water,
          wooded: parsed.wooded ?? prev.wooded,
          region: parsed.region || prev.region,
          photos: parsed.photos?.length ? parsed.photos.join('\n') : prev.photos,
        }))
      }
    } catch (err) {
      alert('URL parsing failed: ' + err.message)
    } finally {
      setParsingUrl(false)
    }
  }

  function validate() {
    const errs = {}
    if (!form.address.trim()) errs.address = 'Address is required'
    if (form.price && parseInt(form.price, 10) > 600000) errs.price = 'Price exceeds hard limit of $600,000'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    setSaving(true)
    try {
      await onSave(formToListing(form))
      onClose()
    } catch (err) {
      alert('Save failed: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <h2 className="text-lg font-semibold text-stone-800">
            {isEdit ? 'Edit Listing' : 'Add Listing'}
          </h2>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 rounded-lg p-1"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {/* URL + Parse */}
          <div>
            <label className={labelClass}>Listing URL</label>
            <div className="flex gap-2">
              <input
                type="url"
                className={inputClass}
                placeholder="https://www.domain.com.au/..."
                value={form.url}
                onChange={(e) => set('url', e.target.value)}
              />
              <button
                type="button"
                onClick={handleParseUrl}
                disabled={!form.url || parsingUrl}
                className="shrink-0 px-3 py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-700 rounded-lg transition-colors"
              >
                {parsingUrl ? '...' : 'Parse URL'}
              </button>
            </div>
          </div>

          {/* Address */}
          <div>
            <label className={labelClass}>Address *</label>
            <input
              type="text"
              className={`${inputClass} ${errors.address ? 'border-red-300' : ''}`}
              placeholder="123 Forest Road, Bowral NSW 2576"
              value={form.address}
              onChange={(e) => set('address', e.target.value)}
            />
            {errors.address && <p className="text-xs text-red-500 mt-1">{errors.address}</p>}
          </div>

          {/* Price + Drive Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Price (AUD)</label>
              <input
                type="number"
                className={`${inputClass} ${errors.price ? 'border-red-300' : ''}`}
                placeholder="450000"
                min="0"
                max="600000"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
              />
              {priceWarning && (
                <p className={`text-xs mt-1 ${parseInt(form.price,10) > 600000 ? 'text-red-500' : 'text-amber-600'}`}>
                  {priceWarning}
                </p>
              )}
              {errors.price && <p className="text-xs text-red-500 mt-1">{errors.price}</p>}
            </div>
            <div>
              <label className={labelClass}>Drive Time (min from Sydney)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  className={inputClass}
                  placeholder="90"
                  min="0"
                  value={form.drive_time_minutes}
                  onChange={(e) => set('drive_time_minutes', e.target.value)}
                />
                <button
                  type="button"
                  onClick={handleFetchDriveTime}
                  disabled={!form.address || fetchingDrive}
                  className="shrink-0 px-3 py-2 text-xs font-medium bg-stone-100 hover:bg-stone-200 disabled:opacity-50 text-stone-700 rounded-lg transition-colors"
                >
                  {fetchingDrive ? '...' : 'Fetch'}
                </button>
              </div>
            </div>
          </div>

          {/* Bedrooms + Land size */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Bedrooms</label>
              <input
                type="number"
                className={inputClass}
                placeholder="2"
                min="0"
                max="10"
                value={form.bedrooms}
                onChange={(e) => set('bedrooms', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Land Size</label>
              <input
                type="number"
                className={inputClass}
                placeholder="2000"
                min="0"
                step="any"
                value={form.land_size}
                onChange={(e) => set('land_size', e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass}>Unit</label>
              <select
                className={inputClass}
                value={form.land_size_unit}
                onChange={(e) => set('land_size_unit', e.target.value)}
              >
                <option value="sqm">sqm</option>
                <option value="ha">ha</option>
              </select>
            </div>
          </div>

          {/* Region + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Region</label>
              <select
                className={inputClass}
                value={form.region}
                onChange={(e) => set('region', e.target.value)}
              >
                {REGIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                className={inputClass}
                value={form.status}
                onChange={(e) => set('status', e.target.value)}
              >
                {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-4">
            {[
              { key: 'near_water', label: '💧 Near Water (river/lake)', primary: true },
              { key: 'fireplace',  label: '🔥 Fireplace' },
              { key: 'wooded',     label: '🌲 Wooded/Bush Setting' },
            ].map(({ key, label, primary }) => (
              <label
                key={key}
                className={`flex items-center gap-2 cursor-pointer text-sm font-medium select-none
                  ${primary ? 'text-blue-700' : 'text-stone-700'}`}
              >
                <div
                  className={`w-9 h-5 rounded-full transition-colors relative ${
                    form[key] ? (primary ? 'bg-blue-500' : 'bg-amber-500') : 'bg-stone-200'
                  }`}
                  onClick={() => set(key, !form[key])}
                >
                  <div
                    className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      form[key] ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </div>
                {label}
              </label>
            ))}
          </div>

          {/* Photos */}
          <div>
            <label className={labelClass}>Photo URLs (one per line)</label>
            <textarea
              className={`${inputClass} min-h-[80px] resize-y font-mono text-xs`}
              placeholder="https://..."
              value={form.photos}
              onChange={(e) => set('photos', e.target.value)}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 text-sm font-medium text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-amber-500 hover:bg-amber-600 disabled:opacity-50 rounded-lg transition-colors"
            >
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
