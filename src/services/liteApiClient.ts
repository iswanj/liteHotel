import {
  API_BASE_URL,
  API_HOST,
  API_VERSION,
  DEFAULT_PAGE_SIZE,
  HOTELS_PATH,
  MAX_PAGE_SIZE,
  PLACES_PATH,
  REQUEST_TIMEOUT_MS,
} from '../constants/api'

export type LiteApiErrorKind =
  | 'timeout'
  | 'aborted'
  | 'network'
  | 'http'
  | 'parse'
  | 'validation'
  | 'config'

export class LiteApiError extends Error {
  readonly kind: LiteApiErrorKind
  readonly status?: number
  readonly code?: number | string

  constructor(
    message: string,
    kind: LiteApiErrorKind,
    options?: { status?: number; code?: number | string; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined)
    this.name = 'LiteApiError'
    this.kind = kind
    this.status = options?.status
    this.code = options?.code
  }
}

export type PlaceSuggestion = {
  placeId: string
  displayName: string
  formattedAddress: string
  types: string[]
}

export type HotelListItem = {
  id: string
  name: string
  address: string
  city: string
  country: string
  stars: number | null
  rating: number | null
  thumbnail: string | null
  mainPhoto: string | null
}

export type HotelListPage = {
  hotels: HotelListItem[]
  total: number
  hotelIds: string[]
  offset: number
  limit: number
}

export type SearchPlacesParams = {
  textQuery: string
  signal?: AbortSignal
}

export type ListHotelsParams = {
  placeId: string
  limit?: number
  offset?: number
  signal?: AbortSignal
}

type JsonObject = Record<string, unknown>

const ALLOWED_PATHS = new Set([PLACES_PATH, HOTELS_PATH])

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

function readErrorName(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const name = (error as { name?: unknown }).name
    return typeof name === 'string' ? name : undefined
  }
  return undefined
}

function isAbortError(error: unknown): boolean {
  const name = readErrorName(error)
  return name === 'AbortError' || name === 'TimeoutError'
}

function abortKind(signal: AbortSignal | undefined, error: unknown): LiteApiErrorKind {
  const reasonName = signal?.aborted ? readErrorName(signal.reason) : undefined
  const errorName = readErrorName(error)
  if (reasonName === 'TimeoutError' || errorName === 'TimeoutError') return 'timeout'
  return 'aborted'
}

/**
 * Combine TanStack Query cancellation with a request timeout.
 * NitroUI AbortSignal supports `timeout()` and abort listeners, but not `AbortSignal.any()`.
 */
function createRequestSignal(
  timeoutMs: number,
  parent?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  if (parent === undefined) {
    return { signal: timeoutSignal, cleanup: () => undefined }
  }

  const controller = new AbortController()

  const abortFrom = (source: AbortSignal) => {
    if (!controller.signal.aborted) {
      controller.abort(source.reason)
    }
  }

  const onParentAbort = () => abortFrom(parent)
  const onTimeoutAbort = () => abortFrom(timeoutSignal)

  if (parent.aborted) {
    abortFrom(parent)
  } else {
    parent.addEventListener('abort', onParentAbort)
  }

  if (timeoutSignal.aborted) {
    abortFrom(timeoutSignal)
  } else {
    timeoutSignal.addEventListener('abort', onTimeoutAbort)
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      parent.removeEventListener('abort', onParentAbort)
      timeoutSignal.removeEventListener('abort', onTimeoutAbort)
    },
  }
}

function assertAllowedApiUrl(url: URL, expectedPath: string): void {
  if (url.protocol !== 'https:' || url.hostname !== API_HOST) {
    throw new LiteApiError('LiteAPI requests must use the allowlisted HTTPS host.', 'config')
  }
  if (url.username !== '' || url.password !== '') {
    throw new LiteApiError('LiteAPI requests must not include URL credentials.', 'config')
  }
  const expectedPathname = `/${API_VERSION}${expectedPath}`
  if (url.pathname !== expectedPathname) {
    throw new LiteApiError('LiteAPI requests must use a known API path.', 'config')
  }
}

function buildApiUrl(path: string, params: URLSearchParams): string {
  if (!ALLOWED_PATHS.has(path)) {
    throw new LiteApiError('LiteAPI requests must use a known API path.', 'config')
  }

  const url = new URL(`${API_BASE_URL}/${API_VERSION}${path}`)
  url.search = params.toString()
  assertAllowedApiUrl(url, path)
  return url.toString()
}

function readApiErrorPayload(payload: unknown): { message: string; code?: number | string } {
  if (!isObject(payload) || !isObject(payload.error)) {
    return { message: 'LiteAPI request failed.' }
  }

  const message =
    asString(payload.error.message) ??
    asString(payload.error.description) ??
    'LiteAPI request failed.'
  const codeValue = payload.error.code
  const code =
    typeof codeValue === 'number' || typeof codeValue === 'string' ? codeValue : undefined

  return { message, code }
}

async function parseJsonBody(response: { json: () => Promise<unknown> }): Promise<unknown> {
  try {
    return await response.json()
  } catch (cause) {
    throw new LiteApiError('LiteAPI returned a response that could not be parsed.', 'parse', {
      cause,
    })
  }
}

async function requestJson(
  path: string,
  params: URLSearchParams,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = buildApiUrl(path, params)
  const { signal: requestSignal, cleanup } = createRequestSignal(REQUEST_TIMEOUT_MS, signal)

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-API-Key': readLiteApiKey(),
        accept: 'application/json',
      },
      signal: requestSignal,
    })

    const payload = await parseJsonBody(response)

    if (response.ok === false) {
      const apiError = readApiErrorPayload(payload)
      throw new LiteApiError(apiError.message, 'http', {
        status: response.status,
        code: apiError.code,
      })
    }

    return payload
  } catch (error) {
    if (error instanceof LiteApiError) throw error
    if (requestSignal.aborted || isAbortError(error)) {
      const kind = abortKind(requestSignal, error)
      throw new LiteApiError(
        kind === 'timeout' ? 'LiteAPI request timed out.' : 'LiteAPI request was cancelled.',
        kind,
        { cause: error },
      )
    }
    throw new LiteApiError('LiteAPI request failed due to a network error.', 'network', {
      cause: error,
    })
  } finally {
    cleanup()
  }
}

function narrowPlace(value: unknown): PlaceSuggestion | null {
  if (!isObject(value)) return null
  const placeId = asString(value.placeId)
  const displayName = asString(value.displayName)
  if (placeId === null || displayName === null) return null

  return {
    placeId,
    displayName,
    formattedAddress: asString(value.formattedAddress) ?? '',
    types: asStringArray(value.types),
  }
}

function narrowHotel(value: unknown): HotelListItem | null {
  if (!isObject(value)) return null
  const id = asString(value.id)
  const name = asString(value.name)
  if (id === null || name === null) return null

  return {
    id,
    name,
    address: asString(value.address) ?? '',
    city: asString(value.city) ?? '',
    country: asString(value.country) ?? '',
    stars: asFiniteNumber(value.stars) ?? asFiniteNumber(value.starRating),
    rating: asFiniteNumber(value.rating),
    thumbnail: asString(value.thumbnail),
    mainPhoto: asString(value.main_photo),
  }
}

function narrowHotelIds(value: unknown, hotels: HotelListItem[]): string[] {
  if (Array.isArray(value)) {
    return asStringArray(value)
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0)
  }
  return hotels.map((hotel) => hotel.id)
}

function readLiteApiKey(): string {
  // NitroUI replaces this exact `process.env.NITRO_PUBLIC_*` read at build time.
  const apiKey = process.env.NITRO_PUBLIC_LITEAPI_API_KEY
  if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    throw new LiteApiError('LiteAPI API key is not configured.', 'config')
  }
  return apiKey
}

function requirePositiveInt(value: number, field: string, max?: number): number {
  if (!Number.isInteger(value) || value < 0 || (max !== undefined && value > max)) {
    throw new LiteApiError(`Invalid ${field} for LiteAPI request.`, 'validation')
  }
  return value
}

export async function searchPlaces({
  textQuery,
  signal,
}: SearchPlacesParams): Promise<PlaceSuggestion[]> {
  const query = textQuery.trim()
  if (query.length === 0) {
    throw new LiteApiError('Place search requires a non-empty text query.', 'validation')
  }

  const params = new URLSearchParams()
  params.set('textQuery', query)

  const payload = await requestJson(PLACES_PATH, params, signal)
  if (!isObject(payload) || !Array.isArray(payload.data)) {
    throw new LiteApiError('LiteAPI places response was missing a data list.', 'parse')
  }

  return payload.data.flatMap((item) => {
    const place = narrowPlace(item)
    return place === null ? [] : [place]
  })
}

export async function listHotels({
  placeId,
  limit = DEFAULT_PAGE_SIZE,
  offset = 0,
  signal,
}: ListHotelsParams): Promise<HotelListPage> {
  const trimmedPlaceId = placeId.trim()
  if (trimmedPlaceId.length === 0) {
    throw new LiteApiError('Hotel search requires a placeId.', 'validation')
  }

  const pageLimit = requirePositiveInt(limit, 'limit', MAX_PAGE_SIZE)
  if (pageLimit < 1) {
    throw new LiteApiError('Invalid limit for LiteAPI request.', 'validation')
  }
  const pageOffset = requirePositiveInt(offset, 'offset')

  const params = new URLSearchParams()
  params.set('placeId', trimmedPlaceId)
  params.set('limit', String(pageLimit))
  params.set('offset', String(pageOffset))

  const payload = await requestJson(HOTELS_PATH, params, signal)
  if (!isObject(payload) || !Array.isArray(payload.data)) {
    throw new LiteApiError('LiteAPI hotels response was missing a data list.', 'parse')
  }

  const hotels = payload.data.flatMap((item) => {
    const hotel = narrowHotel(item)
    return hotel === null ? [] : [hotel]
  })
  const total = asFiniteNumber(payload.total) ?? hotels.length

  return {
    hotels,
    total: total < 0 ? hotels.length : Math.trunc(total),
    hotelIds: narrowHotelIds(payload.hotelIds, hotels),
    offset: pageOffset,
    limit: pageLimit,
  }
}
