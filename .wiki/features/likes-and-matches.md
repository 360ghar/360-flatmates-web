# Likes and matches

Active contributors: Saksham

Likes and matches are the two inboxes that follow the swipe deck. Likes shows the people who liked you and are waiting for your response. Matches shows the mutual connections, where both sides swiped right and a conversation can start. This page covers how the two lists are fetched, how the unmatch flow works, and how real-time events keep both lists fresh. For how a like is created in the first place, see [Compatibility matching and the swipe deck](compatibility-matching/index.md). For the chat that follows a match, see [Messaging](messaging.md).

## Two inboxes, one shared grid

Both pages are thin wrappers around a shared `PeopleGrid` component:

- **Likes** (`src/features/matches/pages/LikesPage.tsx`) calls `useIncomingLikesInfinite()` and passes a "Match" CTA label. The empty state reads "No likes yet" with "Likes show up here as soon as someone likes your profile."
- **Matches** (`src/features/matches/components/MatchesGrid.tsx`, shown by `MatchesPage` and by the Matches tab of `LikesPage`) calls `useMatches()` and passes a "Chat" CTA label. The empty state reads "No matches yet" with "Like someone who liked you, and you match."

Each page hands the query and a `getProfileProps` adapter to `PeopleGrid` (`src/features/matches/components/PeopleGrid.tsx`), which handles loading skeletons, error retry, empty states, and the responsive grid. Both inboxes map their `peer` through `profileToProfileGridCardProps` so the cards render identically regardless of source. The only differences are the page title, subtitle, CTA label, and empty-state copy.

## Fetching the lists

All three queries live in `src/features/matches/hooks/useMatches.ts`:

| Hook | Endpoint | Query key | Returns |
| --- | --- | --- | --- |
| `useIncomingLikesInfinite()` | `GET /flatmates/likes?limit=&cursor=` | `["incoming-likes", "infinite"]` | `InfiniteData<IncomingLikeCursorPage>` (`pages` holds the cursor pages, page size 20) |
| `useMatches()` | `GET /flatmates/matches` | `["matches"]` | `MatchSummary[]` |
| `useUnmatchMutation()` | `PUT /flatmates/matches/{id}/unmatch` | invalidates `matches` + `conversations` | `{ message: string }` |

`useIncomingLikesInfinite` fetches cursor-paginated pages of 20 via `GET /flatmates/likes?limit=&cursor=`, keyed `["incoming-likes", "infinite"]` (see `incomingLikesInfiniteOptions` in `useMatches.ts`). Both list queries use `isLoading` (not `isFetching`) for skeleton decisions, per the project's async-state rules, so a background refetch does not flash a skeleton over already-rendered cards.

## The unmatch flow

`useUnmatchMutation` sends a `PUT` to `/flatmates/matches/{matchId}/unmatch`. On success it invalidates two query keys: `["matches"]` (so the match disappears from the inbox) and `["conversations"]` (so the linked chat thread is removed from the conversation list). Invalidating conversations is what keeps the two surfaces in sync: a match and its conversation share a lifecycle, so removing one must clean up the other. Because the invalidation is on the `onSuccess` callback, a failed unmatch leaves both lists untouched and the user can retry.

## Match context card

When a match originated from a listing interest (rather than a pure profile match), the match carries context: the property that sparked it. `MatchContextCard` (`src/features/chat/components/MatchContextCard.tsx`) renders this context as an expandable row. Collapsed, it shows a thumbnail, title, mode badge, rent via `PriceText`, and locality. Expanded, it reveals an optional `details` block and a "View Listing" secondary button. The whole header is a single `button` with `aria-expanded`, so the expand toggle is keyboard accessible, and the chevron rotates 90 degrees on open to signal state.

## Real-time refresh via Supabase Broadcast

Both inboxes stay current without polling. `useFlatmatesRealtime` (`src/hooks/useFlatmatesRealtime.ts`) subscribes to the bootstrap-configured private Broadcast channel, and its invalidation switch handles a `new_match` event by invalidating these keys:

- `["swipes", "deck"]`, so the deck refilters and does not show a now-matched profile again.
- `["matches"]`, so the new match appears in the matches inbox.
- `["incoming-likes"]`, `["outgoing-likes"]`, and `["conversations"]`, so related inboxes and the chat list reconcile.

This means the moment the backend records a mutual like, the matches list refetches and the new card slides in. The event itself carries no payload that the UI trusts for rendering; it is purely a cache-invalidation signal, and the query refetch supplies the authoritative data. See [Real-time](real-time.md) for the Broadcast lifecycle.

```mermaid
graph LR
    B["FastAPI backend"] -->|new_match Broadcast event| H["useFlatmatesRealtime hook"]
    H --> Q["invalidateForEvent"]
    Q --> Q1["invalidate swipes/deck"]
    Q --> Q2["invalidate matches"]
    Q2 --> M["useMatches refetch"]
    M --> MP["MatchesPage grid"]
```

## Other event types

For completeness, the Broadcast handler also invalidates conversations on related message events (see [Messaging](messaging.md)). `new_match` is the event that moves a profile into the matches inbox and refreshes the likes/matches surfaces directly.

## Source-of-truth docs

For the product definition of likes, super-likes, matches, and unmatch semantics, see [plans/prd.md](../../plans/prd.md). For the page-by-page spec of the likes and matches inboxes, see [plans/ui_ux.md](../../plans/ui_ux.md). For the async-state rules that govern skeleton, error, and empty handling on these pages, see [DESIGN.md](../../DESIGN.md) section 12.1.

## Key source files

| File | Purpose |
| --- | --- |
| `src/features/matches/pages/LikesPage.tsx` | Likes inbox, wraps `PeopleGrid` with `useIncomingLikesInfinite` |
| `src/features/matches/pages/MatchesPage.tsx` | Matches page, wraps `MatchesGrid` |
| `src/features/matches/components/MatchesGrid.tsx` | Match cards with chat and unmatch, wraps `PeopleGrid` with `useMatches` |
| `src/features/matches/hooks/useMatches.ts` | `useIncomingLikesInfinite`, `useMatches`, `useUnmatchMutation` |
| `src/features/chat/components/MatchContextCard.tsx` | Expandable listing-context row for listing-originated matches |
| `src/hooks/useFlatmatesRealtime.ts` | Supabase Broadcast subscription, `new_match` invalidation of the matches query |
