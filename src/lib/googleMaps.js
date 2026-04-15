/**
 * Cabin Hunter — Google Maps Distance Matrix integration
 *
 * INSERT YOUR GOOGLE MAPS API KEY HERE — Get it from https://console.cloud.google.com/
 * Enable the "Distance Matrix API" in the Google Cloud Console.
 *
 * ⚠️  IMPORTANT — API KEY SECURITY:
 * This file calls the Distance Matrix API directly from the browser, which means
 * your API key is visible in the client bundle.
 * For personal / private use this is fine — restrict the key in Google Cloud Console
 * to your specific domain (e.g. localhost:5173 and your production domain).
 * For any public-facing deployment, proxy this call through a server-side function
 * (e.g. Supabase Edge Function or a simple Express route) so the key is never
 * exposed in the frontend.
 */

const ORIGIN = 'Sydney CBD, NSW 2000, Australia'

function getApiKey() {
  return import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
}

/**
 * Get the estimated drive time (in minutes) from Sydney CBD to a given address.
 *
 * @param {string} destinationAddress — full street address
 * @returns {Promise<number|null>} drive time in minutes, or null on failure
 */
export async function getDriveTime(destinationAddress) {
  const apiKey = getApiKey()
  if (!apiKey) {
    console.warn(
      'No Google Maps API key configured. ' +
      'Set VITE_GOOGLE_MAPS_API_KEY in your .env file.'
    )
    return null
  }

  if (!destinationAddress) return null

  const params = new URLSearchParams({
    origins: ORIGIN,
    destinations: destinationAddress,
    mode: 'driving',
    units: 'metric',
    key: apiKey,
  })

  try {
    // NOTE: The Distance Matrix API does not support CORS for browser-side calls
    // using a server-side proxy is recommended for production.
    // For development, you may need to use a CORS proxy or the Maps JavaScript SDK instead.
    // A simple workaround for personal use: enable "HTTP referrers" restriction on the key.
    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`

    const response = await fetch(url)

    if (!response.ok) {
      console.error('Distance Matrix API HTTP error:', response.status)
      return null
    }

    const data = await response.json()

    if (data.status !== 'OK') {
      console.error('Distance Matrix API error status:', data.status, data.error_message)
      return null
    }

    const element = data.rows?.[0]?.elements?.[0]
    if (!element || element.status !== 'OK') {
      console.warn('Could not calculate drive time for:', destinationAddress)
      return null
    }

    // duration.value is in seconds
    const minutes = Math.round(element.duration.value / 60)
    return minutes
  } catch (err) {
    console.error('getDriveTime failed:', err)
    return null
  }
}

/**
 * Format drive time minutes into a human-readable string.
 * @param {number|null} minutes
 * @returns {string}
 */
export function formatDriveTime(minutes) {
  if (minutes === null || minutes === undefined) return 'Unknown'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}min`
  if (m === 0) return `${h}h`
  return `${h}h ${m}min`
}
