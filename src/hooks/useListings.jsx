import { useState, useEffect, useCallback } from 'react'
import { getListings, saveListings, getVotesForListing } from '../lib/storage.jsx'
import { computeScore } from '../lib/scoring.jsx'

/**
 * Reads listings from localStorage, applies filters/sort in JS, and
 * re-reads whenever any component writes to storage (via the
 * 'cabin_hunter_update' CustomEvent).
 */
export function useListings(filters = {}) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error] = useState(null)

  const loadListings = useCallback(() => {
    setLoading(true)
    let all = getListings()

    // Recompute scores live so vote bonuses are always current
    all = all.map((listing) => {
      const votes = getVotesForListing(listing.id)
      const { score } = computeScore(listing, votes)
      return { ...listing, score }
    })

    // ── Filters ──────────────────────────────────────────────
    if (filters.status)              all = all.filter((l) => l.status === filters.status)
    if (filters.region)              all = all.filter((l) => l.region === filters.region)
    if (filters.nearWater === true)  all = all.filter((l) => l.near_water === true)
    if (filters.minPrice)            all = all.filter((l) => l.price >= filters.minPrice)
    if (filters.maxPrice)            all = all.filter((l) => l.price <= filters.maxPrice)
    if (filters.minBeds)             all = all.filter((l) => (l.bedrooms || 0) >= filters.minBeds)
    if (filters.maxDriveTime)        all = all.filter((l) =>
      !l.drive_time_minutes || l.drive_time_minutes <= filters.maxDriveTime
    )

    // ── Sort ─────────────────────────────────────────────────
    const sortBy = filters.sortBy || 'created_at'
    all = [...all].sort((a, b) => {
      if (sortBy === 'score')               return (b.score ?? -1) - (a.score ?? -1)
      if (sortBy === 'price')               return (a.price ?? Infinity) - (b.price ?? Infinity)
      if (sortBy === 'drive_time_minutes')  return (a.drive_time_minutes ?? Infinity) - (b.drive_time_minutes ?? Infinity)
      return new Date(b.created_at) - new Date(a.created_at) // default: newest first
    })

    setListings(all)
    setLoading(false)
  }, [
    filters.status,
    filters.region,
    filters.nearWater,
    filters.minPrice,
    filters.maxPrice,
    filters.minBeds,
    filters.maxDriveTime,
    filters.sortBy,
  ])

  useEffect(() => {
    loadListings()
    window.addEventListener('cabin_hunter_update', loadListings)
    return () => window.removeEventListener('cabin_hunter_update', loadListings)
  }, [loadListings])

  // ── Mutations ─────────────────────────────────────────────

  function addListing(data) {
    const now = new Date().toISOString()
    const newListing = { ...data, id: crypto.randomUUID(), created_at: now, updated_at: now }
    const all = getListings()
    saveListings([newListing, ...all])
    return newListing
  }

  function updateListing(id, updates) {
    const all = getListings()
    const idx = all.findIndex((l) => l.id === id)
    if (idx === -1) throw new Error('Listing not found')
    const updated = { ...all[idx], ...updates, updated_at: new Date().toISOString() }
    const newAll = [...all]
    newAll[idx] = updated
    saveListings(newAll)
    return updated
  }

  function deleteListing(id) {
    saveListings(getListings().filter((l) => l.id !== id))
  }

  function refreshScore(listing, votes) {
    const { score } = computeScore(listing, votes)
    return updateListing(listing.id, { score })
  }

  return { listings, loading, error, refetch: loadListings, addListing, updateListing, deleteListing, refreshScore }
}
