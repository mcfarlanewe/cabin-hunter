/**
 * Cabin Hunter — Domain Developer API integration
 *
 * INSERT YOUR DOMAIN API KEY HERE — Get it from https://developer.domain.com.au/
 * Note: Domain API keys require approval. Apply at the link above.
 * Once approved, add your key to .env as VITE_DOMAIN_API_KEY.
 */

const BASE_URL = 'https://api.domain.com.au/v1'

function getApiKey() {
  return import.meta.env.VITE_DOMAIN_API_KEY || ''
}

/**
 * Map a Domain API listing response to our internal listing format.
 *
 * @param {object} apiResult — raw Domain API listing object
 * @returns {object} partial listing object
 */
export function parseDomainListing(apiResult) {
  if (!apiResult) return {}

  const listing = apiResult.listing || apiResult

  // Normalise address
  const addrParts = listing.propertyDetails?.displayableAddress ||
    [
      listing.propertyDetails?.streetNumber,
      listing.propertyDetails?.street,
      listing.propertyDetails?.suburb,
      listing.propertyDetails?.state,
      listing.propertyDetails?.postcode,
    ]
      .filter(Boolean)
      .join(' ')

  // Detect keywords in headline / description
  const desc = [
    listing.headline || '',
    listing.description || '',
    listing.propertyDetails?.features?.join(' ') || '',
  ]
    .join(' ')
    .toLowerCase()

  const hasFireplace = /fireplace|wood.?fire|combustion/i.test(desc)
  const nearWater = /river|lake|creek|dam|waterfront|water.?front|waterway/i.test(desc)
  const wooded = /bush|wooded|forest|timber|treed|acreage/i.test(desc)

  // Photos — Domain returns them under `media`
  const photos = (listing.media || [])
    .filter((m) => m.category === 'Image' || m.type === 'photo')
    .map((m) => m.url)
    .slice(0, 10)

  // Land size
  let landSize = listing.propertyDetails?.landArea ?? null
  const landSizeUnit = landSize && landSize < 10 ? 'ha' : 'sqm'

  // Map Domain property type to a rough check
  const propType = listing.propertyDetails?.propertyType || ''

  // Derive region from suburb/state
  const suburb = (listing.propertyDetails?.suburb || '').toLowerCase()
  const region = deriveRegion(suburb)

  return {
    address: addrParts,
    price: listing.priceDetails?.price ?? listing.priceDetails?.displayPrice ?? null,
    url: listing.seoUrl
      ? `https://www.domain.com.au/${listing.seoUrl}`
      : null,
    photos,
    bedrooms: listing.propertyDetails?.bedrooms ?? 0,
    land_size: landSize,
    land_size_unit: landSizeUnit,
    fireplace: hasFireplace,
    near_water: nearWater,
    wooded,
    region,
    status: 'watching',
    domain_listing_id: String(listing.id || listing.listingId || ''),
  }
}

/**
 * Attempt to map a suburb name to one of our regions.
 * This is a best-effort heuristic.
 *
 * @param {string} suburb — lowercase suburb name
 * @returns {string} region key
 */
function deriveRegion(suburb) {
  const blueMountains = [
    'katoomba', 'leura', 'blackheath', 'mount victoria', 'springwood',
    'hazelbrook', 'lawson', 'wentworth falls', 'woodford', 'blaxland',
    'lithgow', 'bell', 'bilpin', 'hartley',
  ]
  const southernHighlands = [
    'bowral', 'mittagong', 'moss vale', 'berrima', 'bundanoon',
    'robertson', 'burrawang', 'sutton forest', 'exeter', 'hill top',
  ]
  const kangarooValley = [
    'kangaroo valley', 'berry', 'nowra', 'fitzroy falls', 'barrengarry',
    'hampden', 'cambewarra',
  ]
  const hunterValley = [
    'pokolbin', 'cessnock', 'maitland', 'singleton', 'broke',
    'lovedale', 'rothbury', 'branxton',
  ]
  const centralCoast = [
    'gosford', 'wyong', 'terrigal', 'avoca', 'pearl beach',
    'patonga', 'woy woy', 'umina', 'ettalong',
  ]
  const snowyMountains = [
    'jindabyne', 'thredbo', 'cooma', 'adaminaby', 'berridale',
    'dalgety', 'bombala',
  ]

  if (blueMountains.some((s) => suburb.includes(s))) return 'blue_mountains'
  if (southernHighlands.some((s) => suburb.includes(s))) return 'southern_highlands'
  if (kangarooValley.some((s) => suburb.includes(s))) return 'kangaroo_valley'
  if (hunterValley.some((s) => suburb.includes(s))) return 'hunter_valley'
  if (centralCoast.some((s) => suburb.includes(s))) return 'central_coast'
  if (snowyMountains.some((s) => suburb.includes(s))) return 'snowy_mountains'
  return 'other'
}

/**
 * Search Domain listings.
 *
 * @param {object} filters — optional overrides for search params
 * @returns {Promise<object[]>} array of parsed listing objects
 */
export async function searchListings(filters = {}) {
  const apiKey = getApiKey()
  if (!apiKey) {
    console.warn('No Domain API key configured. Set VITE_DOMAIN_API_KEY in your .env file.')
    return []
  }

  // Build locations array from filter regions
  const regionLocations = buildLocations(filters.regions || [])

  const body = {
    listingType: 'Sale',
    propertyTypes: ['House', 'AcreageSemiRural', 'RuralCommercialFarming'],
    minBedrooms: filters.minBedrooms ?? 1,
    maxBedrooms: filters.maxBedrooms ?? 3,
    maxPrice: filters.maxPrice ?? 500000,
    keywords: filters.keywords ?? ['cabin', 'cottage', 'bush', 'timber', 'rural retreat'],
    locations: regionLocations.length > 0 ? regionLocations : defaultLocations(),
    pageSize: filters.pageSize ?? 20,
    page: filters.page ?? 1,
    sort: {
      sortKey: 'Price',
      direction: 'Ascending',
    },
  }

  try {
    const response = await fetch(`${BASE_URL}/listings/residential/_search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const errText = await response.text()
      console.error(`Domain API error ${response.status}:`, errText)
      return []
    }

    const data = await response.json()

    // Domain returns an array of { type, listing } objects
    return (data || []).map((item) => parseDomainListing(item.listing || item))
  } catch (err) {
    console.error('Domain API request failed:', err)
    return []
  }
}

/**
 * Fetch a single listing by its Domain listing ID.
 *
 * @param {string} listingId
 * @returns {Promise<object|null>}
 */
export async function fetchListingById(listingId) {
  const apiKey = getApiKey()
  if (!apiKey || !listingId) return null

  try {
    const response = await fetch(
      `${BASE_URL}/listings/${listingId}`,
      {
        headers: { 'X-Api-Key': apiKey },
      }
    )
    if (!response.ok) return null
    const data = await response.json()
    return parseDomainListing(data)
  } catch (err) {
    console.error('Domain API fetchListingById failed:', err)
    return null
  }
}

// ────────────────────────────────────────────────────────────
// Location helpers
// ────────────────────────────────────────────────────────────

function defaultLocations() {
  return [
    // Blue Mountains
    { state: 'NSW', suburb: 'Katoomba', postCode: '2780' },
    { state: 'NSW', suburb: 'Leura', postCode: '2780' },
    { state: 'NSW', suburb: 'Blackheath', postCode: '2785' },
    // Southern Highlands
    { state: 'NSW', suburb: 'Bowral', postCode: '2576' },
    { state: 'NSW', suburb: 'Bundanoon', postCode: '2578' },
    // Kangaroo Valley
    { state: 'NSW', suburb: 'Kangaroo Valley', postCode: '2577' },
    // Hunter Valley
    { state: 'NSW', suburb: 'Pokolbin', postCode: '2320' },
    // Central Coast
    { state: 'NSW', suburb: 'Pearl Beach', postCode: '2256' },
  ]
}

const REGION_LOCATION_MAP = {
  blue_mountains: [
    { state: 'NSW', suburb: 'Katoomba', postCode: '2780' },
    { state: 'NSW', suburb: 'Leura', postCode: '2780' },
    { state: 'NSW', suburb: 'Blackheath', postCode: '2785' },
    { state: 'NSW', suburb: 'Mount Victoria', postCode: '2786' },
    { state: 'NSW', suburb: 'Springwood', postCode: '2777' },
    { state: 'NSW', suburb: 'Wentworth Falls', postCode: '2782' },
  ],
  southern_highlands: [
    { state: 'NSW', suburb: 'Bowral', postCode: '2576' },
    { state: 'NSW', suburb: 'Mittagong', postCode: '2575' },
    { state: 'NSW', suburb: 'Bundanoon', postCode: '2578' },
    { state: 'NSW', suburb: 'Robertson', postCode: '2577' },
    { state: 'NSW', suburb: 'Moss Vale', postCode: '2577' },
  ],
  kangaroo_valley: [
    { state: 'NSW', suburb: 'Kangaroo Valley', postCode: '2577' },
    { state: 'NSW', suburb: 'Berry', postCode: '2535' },
    { state: 'NSW', suburb: 'Fitzroy Falls', postCode: '2577' },
  ],
  hunter_valley: [
    { state: 'NSW', suburb: 'Pokolbin', postCode: '2320' },
    { state: 'NSW', suburb: 'Cessnock', postCode: '2325' },
    { state: 'NSW', suburb: 'Broke', postCode: '2330' },
    { state: 'NSW', suburb: 'Lovedale', postCode: '2325' },
  ],
  central_coast: [
    { state: 'NSW', suburb: 'Pearl Beach', postCode: '2256' },
    { state: 'NSW', suburb: 'Patonga', postCode: '2256' },
    { state: 'NSW', suburb: 'Woy Woy', postCode: '2256' },
    { state: 'NSW', suburb: 'Terrigal', postCode: '2260' },
  ],
  snowy_mountains: [
    { state: 'NSW', suburb: 'Jindabyne', postCode: '2627' },
    { state: 'NSW', suburb: 'Cooma', postCode: '2630' },
    { state: 'NSW', suburb: 'Adaminaby', postCode: '2629' },
  ],
}

function buildLocations(regions) {
  if (!regions || regions.length === 0) return []
  return regions.flatMap((r) => REGION_LOCATION_MAP[r] || [])
}
