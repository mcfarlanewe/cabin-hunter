import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../lib/supabase.jsx'
import { useAuth } from '../../hooks/useAuth.jsx'

const ITEMS = [
  { key: 'water_source',    label: 'Water source confirmed (town water / tank / bore)' },
  { key: 'septic',          label: 'Septic / sewage system checked' },
  { key: 'mobile_signal',   label: 'Mobile signal tested on site' },
  { key: 'internet',        label: 'Internet connectivity confirmed (NBN / Starlink)' },
  { key: 'bal_rating',      label: 'BAL (Bushfire Attack Level) rating checked' },
  { key: 'flood_zone',      label: 'Flood zone status confirmed' },
  { key: 'council_zoning',  label: 'Council zoning / planning overlays reviewed' },
  { key: 'pest_inspection', label: 'Pest & building inspection ordered' },
  { key: 'strata',          label: 'Strata / body corporate fees (if applicable)' },
  { key: 'nearest_town',    label: 'Distance to nearest town / services noted' },
  { key: 'water_access',    label: 'Water access / frontage confirmed' },
]

function formatDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('en-AU', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default function DueDiligenceChecklist({ listingId }) {
  const { user } = useAuth()
  const [checklist, setChecklist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notes, setNotes] = useState('')

  const fetchChecklist = useCallback(async () => {
    const { data } = await supabase
      .from('checklists')
      .select('*')
      .eq('listing_id', listingId)
      .maybeSingle()

    if (data) {
      setChecklist(data)
      setNotes(data.notes || '')
    }
    setLoading(false)
  }, [listingId])

  useEffect(() => {
    fetchChecklist()
  }, [fetchChecklist])

  async function toggleItem(key) {
    if (!user) return
    const current = checklist?.[key] ?? false
    const updated = !current
    const displayName = user.email?.split('@')[0] || 'User'

    const newState = {
      ...(checklist || {}),
      listing_id: listingId,
      [key]: updated,
      updated_at: new Date().toISOString(),
      updated_by: user.id,
      _updater_name: displayName,
    }

    setChecklist(newState)
    setSaving(true)

    try {
      const upsertData = {
        listing_id: listingId,
        [key]: updated,
        updated_at: new Date().toISOString(),
        updated_by: user.id,
      }

      const { data, error } = await supabase
        .from('checklists')
        .upsert(upsertData, { onConflict: 'listing_id' })
        .select()
        .single()

      if (error) throw error
      setChecklist(data)
    } catch (err) {
      console.error('Checklist save error:', err)
    } finally {
      setSaving(false)
    }
  }

  async function saveNotes() {
    if (!user) return
    setSaving(true)
    try {
      const { data, error } = await supabase
        .from('checklists')
        .upsert(
          { listing_id: listingId, notes, updated_at: new Date().toISOString(), updated_by: user.id },
          { onConflict: 'listing_id' }
        )
        .select()
        .single()

      if (error) throw error
      setChecklist(data)
    } finally {
      setSaving(false)
    }
  }

  const checkedCount = ITEMS.filter((item) => checklist?.[item.key]).length
  const progress = Math.round((checkedCount / ITEMS.length) * 100)

  if (loading) {
    return <div className="h-40 bg-stone-100 rounded-lg animate-pulse" />
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-stone-700">Due Diligence Checklist</h3>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          checkedCount === ITEMS.length
            ? 'bg-green-100 text-green-800'
            : checkedCount > 0
            ? 'bg-amber-100 text-amber-800'
            : 'bg-stone-100 text-stone-600'
        }`}>
          {checkedCount}/{ITEMS.length}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-amber-400 rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Items */}
      <div className="space-y-2">
        {ITEMS.map((item) => {
          const checked = checklist?.[item.key] ?? false
          return (
            <label
              key={item.key}
              className="flex items-center gap-3 cursor-pointer group"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleItem(item.key)}
                className="w-4 h-4 accent-amber-500 shrink-0"
              />
              <span className={`text-sm transition-colors ${checked ? 'text-stone-400 line-through' : 'text-stone-700 group-hover:text-stone-900'}`}>
                {item.label}
              </span>
            </label>
          )
        })}
      </div>

      {/* Notes */}
      <div>
        <label className="block text-xs font-medium text-stone-600 mb-1">Notes</label>
        <textarea
          className="w-full text-sm border border-stone-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none min-h-[80px]"
          placeholder="Any additional notes on due diligence..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
        />
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between">
        {checklist?.updated_at ? (
          <p className="text-xs text-stone-400">
            Last updated {formatDate(checklist.updated_at)}
          </p>
        ) : (
          <span />
        )}
        {saving && <span className="text-xs text-stone-400 animate-pulse">Saving…</span>}
      </div>
    </div>
  )
}
