/**
 * Cabin Hunter — URL Parser
 *
 * Attempts to extract listing data from Domain or REA URLs.
 *
 * Limitations:
 * - Domain.com.au: We can extract the listing ID from the URL path and then
 *   call the Domain API to fetch full details (requires a valid API key).
 * - realestate.com.au: REA does not have a public API. We can only extract
 *   the listing ID and basic info from the URL path itself — no further data
 *   enrichment is possible without scraping (which violates REA ToS).
 */

import { fetchListingById } from './domainApi.jsx'

/**
 * Parses a Domain or REA listing URL and returns a partial listing object.
 *
 * @param {string} url — full listing URL
 * @returns {Promise<object>} partial listing object (fields may be empty)
 */
export async function parseListingUrl(url) {
  if (!url) return {}

  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()

    if (hostname.includes('domain.com.au')) {
      return await parseDomainUrl(url, parsed)
    }

    if (hostname.includes('realestate.com.au')) {
      return parseReaUrl(url, parsed)
    }
  } catch (err) {
    console.warn('parseListingUrl: invalid URL or fetch failed', err)
  }

  return { url }
}

// ────────────────────────────────────────────────────────────
// Domain
// ────────────────────────────────────────────────────────────

/**
 * Domain listing URLs follow this pattern:
 *   https://www.domain.com.au/<address-slug>-<listingId>
 * e.g. https://www.domain.com.au/123-main-street-bowral-nsw-2576-17345678
 *
 * The listing ID is the last numeric segment.
 */
async function parseDomainUrl(url, parsed) {
  const base = { url, source: 'domain' }

  const pathSegments = parsed.pathname.replace(/^\//, '').split('/')
  // The last segment is typically "address-slug-LISTINGID"
  const lastSegment = pathSegments[pathSegments.length - 1] || ''
  const match = lastSegment.match(/(\d{7,})$/)

  if (!match) return base

  const listingId = match[1]
  base.domain_listing_id = listingId

  // Try to fetch full details from Domain API
  const fromApi = await fetchListingById(listingId)
  if (fromApi && fromApi.address) {
    return { ...fromApi, url, domain_listing_id: listingId, source: 'domain' }
  }

  // Fall back to parsing the slug for the address
  const slugWithoutId = lastSegment.replace(/-\d+$/, '')
  const addressFromSlug = slugWithoutId
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  return { ...base, address: addressFromSlug }
}

// ────────────────────────────────────────────────────────────
// realestate.com.au
// ────────────────────────────────────────────────────────────

/**
 * REA listing URLs follow this pattern:
 *   https://www.realestate.com.au/buy/property-house-in-bowral,+nsw+2576/list-1?...
 * or for a specific listing:
 *   https://www.realestate.com.au/property-house-nsw-bowral-135798982
 *
 * We extract the listing ID (last numeric segment) and the address from the slug.
 *
 * NOTE: REA does not have a public API. No further enrichment is possible here.
 * You will need to fill in the details manually after pasting the URL.
 */
function parseReaUrl(url, parsed) {
  const base = { url, source: 'realestate' }

  const pathSegments = parsed.pathname.replace(/^\//, '').split('/')
  const lastSegment = pathSegments[pathSegments.length - 1] || ''

  // Try to extract numeric listing ID
  const idMatch = lastSegment.match(/(\d{8,})$/)
  if (idMatch) {
    base.domain_listing_id = null // REA uses different IDs, not stored in our field
    base._rea_listing_id = idMatch[1]
  }

  // Try to extract address from slug, e.g. "property-house-nsw-bowral-135798982"
  const slugWithoutId = lastSegment
    .replace(/-\d{8,}$/, '')          // remove trailing ID
    .replace(/^property-[a-z]+-/, '') // remove "property-house-"

  if (slugWithoutId) {
    const parts = slugWithoutId.split('-').filter(Boolean)
    // parts might be ['nsw', 'bowral'] — try to reconstruct something useful
    const address = parts
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
    if (address.length > 2) base.address = address
  }

  return base
}
