/**
 * LiteAPI constants for the Home tab POC.
 *
 * The API key is read from `.env` as `NITRO_PUBLIC_LITEAPI_API_KEY`.
 * NitroUI only injects `NITRO_PUBLIC_*` keys into the app. Production keys
 * must not ship in the client bundle; move requests behind a proxy before release.
 */

export const API_BASE_URL = 'https://api.liteapi.travel'
export const API_VERSION = 'v3.0'
export const API_HOST = 'api.liteapi.travel'

export const PLACES_PATH = '/data/places'
export const HOTELS_PATH = '/data/hotels'

export const PLACES_URL = `${API_BASE_URL}/${API_VERSION}${PLACES_PATH}`
export const HOTELS_URL = `${API_BASE_URL}/${API_VERSION}${HOTELS_PATH}`

export const DEFAULT_PAGE_SIZE = 40
export const MAX_PAGE_SIZE = 5000

/** LiteAPI recommends a client timeout of at least 15 seconds. */
export const REQUEST_TIMEOUT_MS = 15_000

export const QUERY_RETRY_COUNT = 2
export const QUERY_RETRY_DELAY_MS = 1_000
export const QUERY_STALE_TIME_MS = 5 * 60 * 1_000
export const QUERY_GC_TIME_MS = 30 * 60 * 1_000
