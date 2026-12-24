# Swipe deck

Active contributors: Saksham

The swipe deck is where compatibility meets action. It takes a ranked list of potential flatmates (see [Compatibility matching](index.md)), renders them one card at a time, and lets the user pass, like, or super-like with a gesture, a keyboard key, or a tap. This page covers the deck component, the gesture and keyboard handlers, the optimistic mutation flow, and the animation bookkeeping. For what happens after a mutual like, see [Likes and matches](../likes-and-matches.md).

## The deck component

`SwipeDeck` in `src/features/swipe/components/SwipeDeck.tsx` is the largest component in the app (around 918 lines). It renders a stack of up to three cards: the current top card plus two behind it for depth. Each card shows a profile photo, name, age, location, mode badge, a `ProgressRing` with the match score, and quick metadata chips (gender, profession, budget).

The deck has two layouts:

- **Collapsed view** (mobile default): a full-bleed photo with an overlay. A tap expands it. A `ChevronDown` affordance bounces at the bottom when there is more detail to read.
- **Expanded view** (desktop default, toggled with Space): a side-by-side split. On tablet and desktop the photo sits on the left at 40 to 45 percent width, and a scrollable details column on the right shows About, Budget and Move-in, Lifestyle chips, and Preferences (gender preference, pets, non-negotiables). On mobile it stacks vertically with the photo on top.

The top card is the `SwipeableCard`, which owns the drag gesture. The two behind it are static `SwipeCard` renders, scaled and offset to read as a stack. When the deck is expanded, the background cards hide so the focus stays on the current profile.

The deck accepts a `profiles` array and keeps its own `currentIndex`. `SwipePage` (`src/features/swipe/pages/SwipePage.tsx`) passes `isAnimating`, local state that locks the deck for the 320 ms a card flies off. The next card is usable while the last swipe is still saving.

## Gestures and the keyboard

There are three input paths, all funnelling into the same `performSwipe` handler inside the deck:

- **Touch and mouse drag** (Framer Motion `drag`). The card tracks `x`, `y`, and derived `rotate`, `likeOpacity`, `passOpacity`, and `superLikeOpacity` motion values. Dragging right reveals a green "LIKE" stamp, left reveals a red "PASS" stamp, and up reveals an amber "SUPER LIKE" stamp. The stamps are `aria-hidden` decorative overlays; the real semantics live in the action bar buttons and the keyboard.
- **Keyboard** (the deck's `onKeyDown` on its focusable `<section>`). `ArrowLeft` passes, `ArrowRight` likes, `ArrowUp` super-likes, `Space` expands or collapses, `Escape` collapses. The section advertises these with `aria-keyshortcuts` and a descriptive `aria-label`. Super-like on the keyboard is disabled when expanded, to avoid clashing with scroll-up intent.
- **Action bar** (`src/features/swipe/components/SwipeActionBar.tsx`). Three circular buttons (X for pass, star for super-like, heart for like) with Framer Motion hover and tap scales, plus a `disabled` state that greys them out while a card flies off.

The thresholds that turn a drag into a swipe live at the top of `SwipeDeck.tsx`:

| Gesture | Threshold | Velocity |
| --- | --- | --- |
| Like (right) | 120px offset | 500px/s |
| Pass (left) | 120px offset | 500px/s |
| Super-like (up) | 80px offset | 400px/s |

When the card is expanded, the horizontal thresholds bump up to 160px and 600px/s to avoid accidental swipes while scrolling the details. Super-like by drag is only honored in collapsed mode, again to avoid conflicting with vertical scroll.

## Action types

Three actions map to three directions and three API payloads:

| Action | Direction | API `action` | Stamp color |
| --- | --- | --- | --- |
| Pass | left | `pass` | error red |
| Like | right | `like` | success green |
| Super-like | up | `super_like` | warning amber |

The action type is the `SwipeAction` enum from `src/lib/data/domain.ts` (`pass | like | super_like`). The `SwipeRequest` sent to the backend carries `target_type: "user"`, the `action`, and the `target_user_id`.

## Optimistic mutation and rollback

`useSwipeAction` in `src/features/swipe/hooks/useSwipes.ts` wraps a `POST /flatmates/swipes` mutation. The animation and the network call overlap, and so can several swipes:

1. The user swipes. `performSwipe` in the deck sets `exitDirection` (local state) and calls `onPass`, `onLike` or `onSuperLike`.
2. `SwipePage.handleSwipeAction` locks the deck for 320 ms and starts the mutation.
3. `onMutate` cancels a running deck fetch and removes the card from every cached deck, so the next card is in place at once.
4. On success, if `did_match` is true, `SwipePage` queues a `MatchCelebration`.
5. On error, only the failed card goes back to its place in the deck, and a "Swipe not saved" toast appears.

## Replenishment and the match celebration

When a swipe settles and a deck has three cards or fewer left, `useSwipeAction` fetches that deck again. The deck query drops people whose swipe is still saving, because the server does not know about those swipes yet. A refill that fails keeps the cards that are left on screen. While an empty deck is loading, the page shows the skeleton, not the empty state.

When a like is mutual, the backend returns `did_match: true`. `SwipePage` finds the matched profile, stores it in local state, and renders a full-screen `MatchCelebration`: a confetti burst (24 particles in terracotta and categorical colors), an accent halo glow, the compatibility ring, and two buttons, "Keep swiping" and "Say hello" (which opens the new conversation). It is a native dialog that stays until dismissed; `Escape` closes it.

```mermaid
sequenceDiagram
    actor U as User
    participant D as SwipeDeck
    participant P as SwipePage
    participant M as useSwipeAction
    participant B as POST /flatmates/swipes
    U->>D: drag / key / button
    D->>D: set exitDirection
    D->>P: onLike(profileId)
    P->>P: lock the deck for 320ms
    P->>M: mutate(like)
    M->>M: remove the card from the cached deck
    M->>B: POST swipe
    B-->>M: did_match
    alt did_match
        M-->>P: onSuccess
        P->>P: show MatchCelebration
    else error
        M->>M: put the failed card back
        M-->>P: onError
        P->>P: push error toast
    end
    M->>M: onSettled refills a deck with 3 cards or fewer
```

## Accessibility

The deck is keyboard-first. The `<section>` is focusable with `tabIndex={0}` and exposes `aria-keyshortcuts`, `aria-label`, and `role="region"`. Every action has a keyboard equivalent, and the action bar buttons carry descriptive `aria-label`s ("Pass", "Super Like", "Like"). `ProgressRing` exposes `role="progressbar"` with `aria-valuenow`. Reduced motion is honored throughout: `useReducedMotion()` disables the drag gesture, the hover lift, and the tap scale, and the stamp overlays are decorative only. For the broader motion and focus rules, see [DESIGN.md](../../../DESIGN.md) sections 9 and 14.

## Source-of-truth docs

For the page-by-page spec of the swipe surface, including the expanded card content and the match celebration, see [plans/ui_ux.md](../../../plans/ui_ux.md). For the product rationale behind likes, super-likes, and match limits, see [plans/prd.md](../../../plans/prd.md). For the animation tokens and the reduced-motion rules, see [DESIGN.md](../../../DESIGN.md) section 9.

## Key source files

| File | Purpose |
| --- | --- |
| `src/features/swipe/components/SwipeDeck.tsx` | Deck, SwipeableCard, static SwipeCard, gesture and keyboard handlers |
| `src/features/swipe/pages/SwipePage.tsx` | Page wiring, mutation handling, MatchCelebration overlay |
| `src/features/swipe/hooks/useSwipes.ts` | `useSwipeDeck` query, `useSwipeAction` mutation |
| `src/features/swipe/components/SwipeActionBar.tsx` | Pass, super-like, like action buttons |
