# Specification: Home Tab — Hotel Discovery & Search (POC)

## 1. Overview & Goals

Build the **Home tab** as a hotel discovery and search screen for a Proof of Concept (POC). Users can type a place or city into a fixed top search bar backed by autocomplete suggestions from LiteAPI's Places endpoint, select a `placeId`, and browse a paginated hotel list below using infinite scroll.

  

### Core Principles

-   **Component-Driven Development (CDD):** Build small, single-responsibility, reusable UI components and compose them cleanly.
    
-   **Performance as a First-Class Citizen:** Debounced autocomplete, virtualized/windowed list rendering, memoized callbacks/items, and minimal re-renders.
    
-   **Security as a First-Class Citizen:** Safe input handling, no secrets/tokens hardcoded into client bundles beyond POC awareness (note trade-offs explicitly), strict response validation, and safe URL/API constants.
    
-   **Readable, Maintainable Code:** Clear naming, explicit TypeScript types, shallow nesting, and predictable state boundaries.
    

## 2. API Specification & Constants

All API endpoints, versions, and POC configuration values live in a single constants file (no `.env` required for this POC). All requests target `[https://api.liteapi.travel](https://api.liteapi.travel)`.

  

### Constants File (`src/constants/api.ts`)

-   `API_BASE_URL = "[https://api.liteapi.travel](https://api.liteapi.travel)"`
    
-   `API_VERSION = "v3.0"`
    
-   Endpoints:
    
    -   Places autocomplete: `${API_BASE_URL}/${API_VERSION}/data/places`
        
    -   Hotels list/search: `${API_BASE_URL}/${API_VERSION}/data/hotels` _(confirm exact v3.0 query params against LiteAPI docs during implementation)_
        
-   Default pagination fallback: `DEFAULT_PAGE_SIZE = 40` (API response remains the source of truth for page size / total count / next-page cursor).
    
-   Request timeouts & retry defaults.
    
-   **Security Note (POC):** Do not commit real production private API keys to git. If LiteAPI requires a key header for the POC, document where a temporary sandbox key is injected locally and plan to proxy requests through a backend/edge worker before production.
    

## 3. State Management Architecture

-   **Server State (TanStack Query):**
    
    -   **Places Autocomplete Query:** Keyed by `["places", "autocomplete", debouncedQuery]`. Enabled only when `debouncedQuery.trim().length >= 2` (or agreed minimum).
        
    -   **Hotels Infinite Query (`useInfiniteQuery`):** Keyed by `["hotels", "list", selectedPlaceId, pageSize]`. Enabled only when `Boolean(selectedPlaceId)`.
        
-   **Local Component / Feature State (`useState` / `useRef`):**
    
    -   Raw search input value.
        
    -   Suggestion dropdown open/closed state & active keyboard/highlight index.
        
    -   Selected place object (`{ placeId, label, subtitle }`).
        
    -   Transient UI feedback (e.g., clear button visibility).
        

## 4. UI & UX Requirements

### Layout Structure

1.  **Fixed Top Header / Search Zone:**
    
    -   Stays pinned at the top of the Home tab while the hotel list scrolls.
        
    -   Contains the search input, clear action, loading indicator, and an **Autocomplete / Suggestion** overlay/dropdown.
        
    -   If `nitro-ui` does not ship a ready-made autocomplete/suggestion component, build a custom `AutocompleteInput` component inside `src/components/` (or `nitro-ui`-aligned path) with accessible roles, empty/error states, and dismiss-on-select/outside-tap behavior.
        
2.  **Bottom Results Area:**
    
    -   Displays the hotel list for the selected `placeId`.
        
    -   **Initial / No Place Selected State:** Prompt user to search and pick a city or place.
        
    -   **Loading State:** Skeleton cards for initial load; subtle footer spinner for next-page fetches.
        
    -   **Empty State:** Explicit **"No hotels found"** message (with option to clear/try another place).
        
    -   **Error State:** Clear retry action without losing the selected place.
        

### Pagination & Infinite Scroll

-   Target **40 items per page**, reading the actual page size / pagination metadata from the API response (do not hardcode slice limits if the API returns a different count; pass the requested limit and derive `nextPage` / `hasNextPage` from the API payload).
    
-   Trigger next-page fetch near the bottom threshold (`onEndReached` / intersection threshold) with `isFetchingNextPage` guards to prevent duplicate requests.
    
-   **List Component (`nitro-ui` check):** Verify whether `nitro-ui` exports a `FlatList` equivalent (e.g., virtualized list/collection component). If yes, use it with `nitro-ui` conventions; if not, wrap the platform list primitive behind a single adapter component in `src/components/` so feature code stays decoupled.
    

## 5. Folder Structure (Production-Grade POC)

If the `nitro-ui` skill recommends a specific placement for UI primitives, follow that convention; otherwise use this structure:

  

```
src/
├── constants/
│   └── api.ts                        # Base URL, v3.0 paths, POC API constants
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
│       └── HomeScreen.tsx            # Screen composition & local UI state
├── components/
│   ├── AutocompleteInput.tsx         # Custom/reusable suggestion dropdown component
│   ├── EmptyState.tsx
│   └── VirtualList.tsx               # Adapter over nitro-ui list equivalent (or fallback)
└── services/
    └── liteApiClient.ts              # Fetch wrapper, timeout, error normalization

```

## 6. Performance & Security Checklist

### Performance

-   **Debounce** place queries (e.g., 250–350ms) and cancel stale requests via `AbortSignal` from TanStack Query.
    
-   **Memoize** `HotelCard` and `renderItem` callbacks; keep `keyExtractor` deterministic (hotel ID).
    
-   **Avoid inline heavy objects/styles** inside list rows; use fixed/predictable card heights where supported by the list component.
    
-   **Configure TanStack Query** `staleTime` and `gcTime` so revisiting a recently searched `placeId` feels instant.
    

### Security

-   **Single host allowlist / constant base:** Always construct URLs from `API_BASE_URL` (`[https://api.liteapi.travel](https://api.liteapi.travel)`)—never interpolate untrusted user input into the host or path.
    
-   **Encode query params** using `URLSearchParams`.
    
-   **Validate & narrow API shapes** at the service boundary (defensive defaults for missing images/ratings/pagination fields).
    
-   **Request timeouts (`AbortController`)** to prevent hung sockets.
    
-   **No sensitive logging** of headers or full raw error payloads in production builds.
    

## 7. Acceptance Criteria

-   [ ] Typing a city/place queries `[https://api.liteapi.travel/v3.0/data/places](https://api.liteapi.travel/v3.0/data/places)` with debouncing and shows autocomplete suggestions.
    
-   [ ] Selecting a suggestion stores `placeId`, closes the dropdown, and triggers the hotel search for that place.
    
-   [ ] Hotel list uses infinite scroll, requests/respects API-driven pagination (~40 items/page), and deduplicates page fetches.
    
-   [ ] Empty hotel results render a clear **"No hotels found"** message.
    
-   [ ] All API endpoints/constants live in `src/constants/api.ts` with no `.env` dependency for the POC.
    
-   [ ] Server state uses TanStack Query; UI/selection state stays in local component state.
    

One quick detail to confirm before scaffolding code: is this a **React Native / Expo** app using `nitro-ui`, and do you want me to check/generate the starter files for `features/home` next?