# Home tab context

Living record of the Home tab hotel discovery feature as it is developed. [SPEC.md](./SPEC.md) is the feature specification and stays unchanged unless the spec itself is revised. This file records what will be built, decisions, the file map, API contracts, and remaining gaps.

**Status:** planned. Feature code, TanStack Query, and shared UI are not implemented yet. Home in `src/App.tsx` is still the NitroUI placeholder.

**Baseline:** `origin/main` at `6ae4fd8` (NitroUI 0.7.0 app + Home spec).

## What will be built

The Home tab becomes a hotel discovery and search screen:

1. User types a city or place into a pinned search header.
2. Debounced autocomplete queries LiteAPI Places and shows suggestions.
3. Selecting a suggestion stores `placeId`, closes the dropdown, and loads hotels for that place.
4. The hotel list paginates with infinite scroll (~40 items per page).
5. Empty, loading, and error states are explicit, and retry keeps the selected place.

This POC uses LiteAPI **static content**, not live rates:

- Places autocomplete
- Hotel list by `placeId`

Hotel detail, live rates, booking, and a production API proxy are out of scope.

```mermaid
flowchart TD
  input[SearchInput] --> debounce[DebouncedQuery]
  debounce --> placesQuery["places autocomplete query"]
  placesQuery --> suggestions[SuggestionDropdown]
  suggestions --> selectedPlace[SelectedPlace]
  selectedPlace --> hotelsQuery["hotels infinite query"]
  hotelsQuery --> hotelList[NitroUI List]
```

## Current state

| Item | State |
|---|---|
| App | NitroUI 0.7.0, not Expo / React Native |
| Home tab | Placeholder in `src/App.tsx` |
| Spec | `src/features/home/SPEC.md` |
| TanStack Query | Not installed |
| LiteAPI client / constants | Not created |
| Shared UI (`AutocompleteInput`, `EmptyState`, `VirtualList`) | Not created |
| Home feature files | Spec only; no screen, hooks, or cards yet |
| Native primitives already available | `fetch`, `URLSearchParams`, `AbortSignal`, `TextInput`, `List`, remote images via `ImageLoader` |

## Decisions

These are the agreed implementation choices. Update this section when a later change revises them.

### Platform and structure

- Build on NitroUI primitives. Do not treat this as an Expo or React Native app.
- Follow the spec folder structure, adapted to NitroUI.
- If the NitroUI skill recommends a placement for UI primitives, follow that; otherwise use `src/components/` for shared adapters.
- Replace the placeholder Home screen in `src/App.tsx` with `HomeScreen`. Keep Explore as-is.
- Wrap the app in TanStack Query `QueryClientProvider` from `src/App.tsx` / `src/index.tsx`.

### Data and API

- Server state lives in TanStack Query. Local UI state stays in `useState` / `useRef`.
- All endpoints, versions, and POC constants live in `src/constants/api.ts`. No `.env` for this POC.
- Hotels are listed with `GET /data/hotels?placeId=&limit=&offset=`, not `POST /hotels/rates`.
- `placeId` on the hotels list searches about 1 km around the place center, or a specific hotel when the `placeId` refers to a property.
- Request `limit=40` (`DEFAULT_PAGE_SIZE`). Derive offset from loaded pages. The API response (`data`, `total`, returned page length) is the source of truth for `hasNextPage`.
- Places query is enabled at 2+ trimmed characters. Debounce is 300ms (spec range 250–350ms).
- TanStack Query `signal` cancels stale place requests.
- Configure `staleTime` / `gcTime` so revisiting a recent place feels instant.
- Client timeout is at least 15 seconds (LiteAPI skill default). Retry with backoff on HTTP 429.

### UI

- NitroUI has no autocomplete. Build `AutocompleteInput` on `TextInput`, with clear, loading, empty/error, tap-to-select, and dismiss behavior.
- `TextInput` is uncontrolled; clear via ref.
- NitroUI `List` is the virtualized list. Wrap it in `VirtualList` over `List` + `ListDataSource`.
- `List` has no `onEndReached`. Trigger the next page when a bound row is near the end, guarded by `isFetchingNextPage`.
- Hotel cards show name, address/city, stars/rating, and `thumbnail` or `main_photo` through a cached `ImageLoader`.
- Recycled rows use stable hotel ids, `recyclingKey`, Android hardware bitmaps, and one-line Core Text labels.
- Header stays pinned; list scrolls underneath; respect safe-area insets.
- Local state only: raw input, dropdown open/highlight, selected place, clear-button visibility.
- Selected place shape: `{ placeId, label, subtitle }`.

### Security (POC)

- LiteAPI requires `X-API-Key` on every request.
- Use the shared sandbox key from `.agents/skills/liteapi-travel/SKILL.md` for sample requests.
- Keep the key out of UI code. Inject it in `src/services/liteApiClient.ts`.
- Do not commit a private production key.
- Document that a production key must move behind a proxy. The LiteAPI skill requires server-side calls and no client-bundled key; this POC accepts a client-side sandbox key as a documented trade-off.
- Construct URLs only from `API_BASE_URL`. Encode query params with `URLSearchParams`. Narrow API shapes at the service boundary. Do not log headers or raw error payloads.

## File map

### Exists now

```
src/
├── App.tsx                         # Home placeholder + Explore tab
├── index.tsx                       # registerApp(App)
└── features/
    └── home/
        ├── SPEC.md                 # Feature specification (do not change unless the spec is revised)
        └── CONTEXT.md              # This living record
```

### Planned

```
src/
├── constants/
│   └── api.ts                        # Base URL, v3.0 paths, page size, timeout, retry defaults
├── features/
│   └── home/
│       ├── components/
│       │   ├── HotelCard.tsx         # Presentational hotel item (memoized)
│       │   ├── HotelListSection.tsx  # Infinite scroll list + empty/error/loading states
│       │   └── PlaceSearchHeader.tsx # Fixed top search bar + autocomplete wiring
│       ├── hooks/
│       │   ├── useDebouncedValue.ts
│       │   ├── useHotelsInfiniteQuery.ts
│       │   └── usePlacesAutocompleteQuery.ts
│       ├── types/
│       │   └── home.types.ts
│       ├── CONTEXT.md
│       ├── SPEC.md
│       └── HomeScreen.tsx            # Screen composition & local UI state
├── components/
│   ├── AutocompleteInput.tsx         # Custom suggestion dropdown on TextInput
│   ├── EmptyState.tsx
│   └── VirtualList.tsx               # Adapter over NitroUI List + ListDataSource
├── services/
│   └── liteApiClient.ts              # Host allowlist, timeout, X-API-Key, error normalization
├── App.tsx                           # QueryClientProvider + HomeScreen tab
└── index.tsx
```

Also planned: add `@tanstack/react-query` to `package.json`.

## API contracts

Host: `https://api.liteapi.travel`  
Version: `v3.0`  
Auth: `X-API-Key` header, plus `accept: application/json`  
Constants file (planned): `src/constants/api.ts`

| Constant | Planned value |
|---|---|
| `API_BASE_URL` | `https://api.liteapi.travel` |
| `API_VERSION` | `v3.0` |
| Places path | `/data/places` |
| Hotels path | `/data/hotels` |
| `DEFAULT_PAGE_SIZE` | `40` |
| Timeout | ≥ 15s |
| Retry | backoff on 429; other retry defaults live in `api.ts` |

### Places autocomplete

`GET https://api.liteapi.travel/v3.0/data/places?textQuery=`

| Query | Use |
|---|---|
| `textQuery` | Required. Debounced search text. |
| `type` | Optional. Not planned for the POC unless implementation needs it. |
| `language` | Optional. |

Success body:

```json
{
  "data": [
    {
      "placeId": "ChIJdd4hrwug2EcRmSrV3Vo6llI",
      "displayName": "London",
      "formattedAddress": "UK",
      "types": ["locality"]
    }
  ]
}
```

Keep `placeId`, `displayName`, and `formattedAddress`. Map to selected place `{ placeId, label: displayName, subtitle: formattedAddress }`.

Query key: `["places", "autocomplete", debouncedQuery]`  
Enabled when `debouncedQuery.trim().length >= 2`.

### Hotels list

`GET https://api.liteapi.travel/v3.0/data/hotels?placeId=&limit=&offset=`

| Query | Use |
|---|---|
| `placeId` | Selected place. Required for this screen. |
| `limit` | Requested page size. Send `40`. API default if omitted is 200; max 5000. |
| `offset` | Rows to skip. Derive from loaded pages (`pageIndex * pageSize`, using actual returned lengths if a page is short). |

Success body (fields the UI cares about):

```json
{
  "data": [
    {
      "id": "lp42fec",
      "name": "Hotel Jadran",
      "address": "Obala dr. Franje Tudmana 52",
      "city": "Sibenik",
      "country": "hr",
      "stars": 3,
      "rating": 8.5,
      "reviewCount": 120,
      "thumbnail": "https://…",
      "main_photo": "https://…"
    }
  ],
  "hotelIds": ["lp42fec"],
  "total": 1004,
  "place": {
    "placeId": "…",
    "displayName": "…"
  }
}
```

Notes:

- `stars` is the hotel class. `rating` is the guest score (about 0–10). Cards show stars and/or rating when present.
- Prefer `thumbnail`, fall back to `main_photo`. Missing images get a defensive placeholder.
- `hotelIds` is the id list for the matching set. Pagination for this screen uses `data`, `total`, and returned page length, not `hotelIds`.
- `place` is present when `placeId` is used.
- `placeId` searches ~1 km around the place center.

Infinite query key: `["hotels", "list", selectedPlaceId, pageSize]`  
Enabled only when `Boolean(selectedPlaceId)`.  
`getNextPageParam` uses API `total` and returned page length.

### Errors

LiteAPI error body shape:

```json
{
  "error": {
    "code": 4002,
    "description": "…",
    "message": "…"
  }
}
```

Normalize at the service boundary. UI retry must not clear the selected place.

## Query and screen behavior

| State | Behavior |
|---|---|
| No place selected | Prompt to search and pick a city or place |
| Initial hotel load | Skeleton cards |
| Next page | Footer spinner |
| Empty hotels | **No hotels found**, with a way to clear / try another place |
| Error | Retry without losing the selected place |
| Autocomplete | Debounced; stale requests cancelled; dropdown dismisses on select |

Acceptance criteria remain those in [SPEC.md](./SPEC.md). Verification after implementation:

- `bun run typecheck`
- Exercise on iOS and/or Android: type a city, pick a suggestion, scroll to load more, empty result, retry after error, clear search
- Confirm autocomplete is debounced and hotel pages do not duplicate
- Update this file with the final file map, API details, and any spec deviations

## Remaining gaps

- Home feature, query client, API constants/client, and shared UI are not implemented.
- Exact `staleTime`, `gcTime`, retry counts, and timeout milliseconds are not chosen yet; they must land in `src/constants/api.ts` during implementation.
- Sandbox key injection path is agreed (service layer, not UI) but the constant/module that holds it is not written.
- Production key handling still needs a backend or edge proxy.
- Device verification has not been run.
- Spec deviations: none yet. Record any here when implementation diverges (for example NitroUI `List` pagination, uncontrolled `TextInput`, or 1 km `placeId` radius vs a city-wide search).

## Out of scope

Hotel detail, live rates, booking, and a production API proxy. Those stay for later features.
