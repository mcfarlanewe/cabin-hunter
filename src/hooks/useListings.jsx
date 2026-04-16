import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase.jsx'
import { computeScore } from '../lib/scoring.jsx'

/**
 * Fetches and subscribes to listings, with optional filters.
 *
 * @param {object} filters
 * @param {string}  filters.status
 * @param {string}  filters.region
 * @param {boolean} filters.nearWater
 * @param {number}  filters.minPrice
 * @param {number}  filters.maxPrice
 * @param {number}  filters.minBeds
 * @param {number}  filters.maxDriveTime
 * @param {string}  filters.sortBy — 'score'|'price'|'drive_time'|'created_at'
 */
export function useListings(filters = {}) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchListings = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      let query = supabase
        .from('listings')
        .select('*')

      if (filters.status)       query = query.eq('status', filters.status)
      if (filters.region)       query = query.eq('region', filters.region)
      if (filters.nearWater === true)  query = query.eq('near_water', true)
      if (filters.minPrice)     query = query.gte('price', filters.minPrice)
      if (filters.maxPrice)     query = query.lte('price', filters.maxPrice)
      if (filters.minBeds)      query = query.gte('bedrooms', filters.minBeds)
      if (filters.maxDriveTime) query = query.lte('drive_time_minutes', filters.maxDriveTime)

      // Default sort
      const sortBy = filters.sortBy || 'created_at'
      const ascending = sortBy === 'price' || sortBy === 'drive_time_minutes'
      if (sortBy === 'score') {
        query = query.order('score', { ascending: false, nullsFirst: false })
      } else if (sortBy === 'price') {
        query = query.order('price', { ascending: true, nullsFirst: false })
      } else if (sortBy === 'drive_time_minutes') {
        query = query.order('drive_time_minutes', { ascending: true, nullsFirst: false })
      } else {
        query = query.order('created_at', { ascending: false })
      }

      const { data, error: fetchError } = await query

      if (fetchError) throw fetchError
      setListings(data || [])
    } catch (err) {
      console.error('useListings fetch error:', err)
      setError(err.message || 'Failed to load listings')
    } finally {
      setLoading(false)
    }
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
    fetchListings()

    // Realtime subscription
    const channel = supabase
      .channel('listings-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'listings' },
        () => { fetchListings() }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [fetchListings])

  // ── Mutations ────────────────────────────────────────────

  async function addListing(listingData) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Not authenticated')

    const { data, error } = await supabase
      .from('listings')
      .insert({ ...listingData, added_by: user.id })
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function updateListing(id, updates) {
    const { data, error } = await supabase
      .from('listings')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return data
  }

  async function deleteListing(id) {
    const { error } = await supabase
      .from('listings')
      .delete()
      .eq('id', id)

    if (error) throw error
  }

  /**
   * Recalculate and persist the score for a listing.
   * Pass in the listing object and its votes array.
   */
  async function refreshScore(listing, votes) {
    const { score } = computeScore(listing, votes)
    await updateListing(listing.id, { score })
    return score
  }

  return {
    listings,
    loading,
    error,
    refetch: fetchListings,
    addListing,
    updateListing,
    deleteListing,
    refreshScore,
  }
}
