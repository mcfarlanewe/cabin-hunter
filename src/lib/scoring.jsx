/**
 * Cabin Hunter — Scoring Engine
 *
 * Computes a score out of 100 for a listing.
 * Breakdown:
 *   Drive time      — up to 10 pts
 *   Bedrooms        — up to 20 pts
 *   Fireplace       — 15 pts
 *   Wooded          — 15 pts
 *   Near water      — 15 pts
 *   Price           — up to 15 pts
 *   Both love bonus — +10 pts
 *   ─────────────────────────────
 *   Max             = 100 pts
 */

/**
 * @param {object} listing  — listing row from Supabase
 * @param {Array}  votes    — array of vote objects for this listing
 * @returns {{ score: number, breakdown: object }}
 */
export function computeScore(listing, votes = []) {
  const breakdown = {
    driveTime: 0,
    bedrooms: 0,
    fireplace: 0,
    wooded: 0,
    nearWater: 0,
    price: 0,
    bothLoveBonus: 0,
  }

  // ── Drive time (up to 10 pts) ──────────────────────────────
  const dt = listing.drive_time_minutes
  if (dt !== null && dt !== undefined) {
    if (dt < 60)        breakdown.driveTime = 10
    else if (dt < 90)   breakdown.driveTime = 8
    else if (dt < 120)  breakdown.driveTime = 5
    else                breakdown.driveTime = 0
  }

  // ── Bedrooms (up to 20 pts) ────────────────────────────────
  const beds = listing.bedrooms ?? 0
  if (beds >= 2)      breakdown.bedrooms = 20
  else if (beds === 1) breakdown.bedrooms = 10
  else                breakdown.bedrooms = 0

  // ── Fireplace (15 pts) ────────────────────────────────────
  if (listing.fireplace) breakdown.fireplace = 15

  // ── Wooded (15 pts) ───────────────────────────────────────
  if (listing.wooded) breakdown.wooded = 15

  // ── Near water (15 pts) ───────────────────────────────────
  if (listing.near_water) breakdown.nearWater = 15

  // ── Price (up to 15 pts) ──────────────────────────────────
  const price = listing.price ?? Infinity
  if (price <= 500000)       breakdown.price = 15
  else if (price <= 525000)  breakdown.price = 5
  else                       breakdown.price = 0

  // ── Both users voted 'love' bonus (+10 pts) ───────────────
  const loveVotes = votes.filter((v) => v.vote === 'love')
  if (loveVotes.length >= 2) breakdown.bothLoveBonus = 10

  const score = Object.values(breakdown).reduce((sum, v) => sum + v, 0)

  return { score, breakdown }
}

/**
 * Returns the score label and colour class for a given score.
 * @param {number|null} score
 * @returns {{ label: string, colorClass: string }}
 */
export function scoreLabel(score) {
  if (score === null || score === undefined) {
    return { label: '—', colorClass: 'bg-gray-200 text-gray-600' }
  }
  if (score >= 80) return { label: `${score}`, colorClass: 'bg-green-100 text-green-800' }
  if (score >= 60) return { label: `${score}`, colorClass: 'bg-amber-100 text-amber-800' }
  return { label: `${score}`, colorClass: 'bg-red-100 text-red-800' }
}
