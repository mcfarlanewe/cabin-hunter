/**
 * localStorage persistence layer — replaces Supabase.
 * No backend, no env vars, no login required.
 *
 * Storage keys:
 *   cabin_hunter_listings   — array of listing objects
 *   cabin_hunter_notes      — array of note objects
 *   cabin_hunter_votes      — { [listingId]: { person1: vote, person2: vote } }
 *   cabin_hunter_checklists — { [listingId]: checklist object }
 *
 * After every write, a 'cabin_hunter_update' CustomEvent is dispatched on window
 * so any component that subscribed will re-read and re-render.
 */

const KEYS = {
  listings:   'cabin_hunter_listings',
  notes:      'cabin_hunter_notes',
  votes:      'cabin_hunter_votes',
  checklists: 'cabin_hunter_checklists',
}

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function persist(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
  window.dispatchEvent(new CustomEvent('cabin_hunter_update', { detail: { key } }))
}

// ── Listings ─────────────────────────────────────────────────────────────────
export function getListings()          { return load(KEYS.listings, []) }
export function saveListings(listings) { persist(KEYS.listings, listings) }

// ── Notes ─────────────────────────────────────────────────────────────────────
export function getNotes()       { return load(KEYS.notes, []) }
export function saveNotes(notes) { persist(KEYS.notes, notes) }

// ── Votes ─────────────────────────────────────────────────────────────────────
// Shape: { [listingId]: { person1: 'love'|'like'|'pass', person2: ... } }
export function getVotes()       { return load(KEYS.votes, {}) }
export function saveVotes(votes) { persist(KEYS.votes, votes) }

/**
 * Returns votes for a single listing as an array compatible with computeScore.
 * e.g. [{ vote: 'love' }, { vote: 'like' }]
 */
export function getVotesForListing(listingId) {
  const all = getVotes()
  return Object.values(all[listingId] || {})
    .filter(Boolean)
    .map((v) => ({ vote: v }))
}

// ── Checklists ────────────────────────────────────────────────────────────────
// Shape: { [listingId]: { water_source, septic, ..., notes, updated_at, updated_by_name } }
export function getChecklists()             { return load(KEYS.checklists, {}) }
export function saveChecklists(checklists)  { persist(KEYS.checklists, checklists) }
