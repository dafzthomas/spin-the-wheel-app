# Convex Wheel Storage Design

Store wheels on the Convex backend with shareable URLs. Anonymous users can create wheels without accounts; signed-in users get permanent ownership and editing. Every wheel lives in Convex from creation, with optimistic updates for snappy UX.

## Data Model

Three Convex tables.

### `wheels`

| Field        | Type                                  | Notes                                          |
|-------------|---------------------------------------|------------------------------------------------|
| name        | string                                | Display name, default "Untitled Wheel"         |
| slug        | string                                | 8-char random alphanumeric, used in URL        |
| ownerId     | string (optional)                     | Clerk `tokenIdentifier`, set on sign-in claim  |
| sessionId   | string                                | Client-generated UUID for anonymous ownership  |
| accessLevel | "view_and_spin" \| "editable"         | Default `view_and_spin`                        |

Indexes: `by_slug`, `by_sessionId`, `by_ownerId`.

### `entries`

| Field    | Type          | Notes                          |
|---------|---------------|--------------------------------|
| wheelId | Id\<"wheels"\> | Foreign key                    |
| name    | string        | Display name on wheel segment  |
| hitCount| number        | Times selected by spin         |
| order   | number        | Display position               |

Index: `by_wheelId`.

### `spinHistory`

| Field      | Type          | Notes              |
|-----------|---------------|--------------------|
| wheelId   | Id\<"wheels"\> | Foreign key        |
| winnerName| string        | Snapshot of name   |
| timestamp | number        | Epoch ms           |

Index: `by_wheelId`.

Entries and spinHistory are separate tables (not arrays on the wheel doc) because both grow without bound.

## Auth & Ownership

### Anonymous flow

- Client generates a `sessionId` (UUID v4) on first visit, persisted in localStorage.
- Creating a wheel passes `sessionId`. No `ownerId` set.
- Client queries wheels by `sessionId` to list "your wheels."
- Editing allowed because `sessionId` matches the wheel's `sessionId`.

### Sign-in claim

- On sign-in, client calls `wheels.claimWheels(sessionId)`.
- Mutation sets `ownerId` to the user's `tokenIdentifier` on all wheels where `sessionId` matches and `ownerId` is unset.
- After claim, ownership is permanent. `sessionId` no longer needed for those wheels.

### Authorization levels

| Role             | Condition                                                     | Capabilities                                    |
|-----------------|---------------------------------------------------------------|-------------------------------------------------|
| Owner           | Signed in, `ownerId` matches                                  | Full control: edit, delete, change access level |
| Session holder  | Anonymous, `sessionId` matches, no `ownerId`                   | Full control (same as owner, pre-claim)         |
| Visitor (spin)  | Accessing a wheel with `accessLevel = "view_and_spin"`         | Read entries, spin, view history                |
| Visitor (edit)  | Accessing a wheel with `accessLevel = "editable"`              | Add/remove entries, spin — cannot delete wheel or change access |

Authorization is checked server-side in every mutation. A shared `checkWheelAccess(ctx, wheel, sessionId)` helper returns `"owner" | "editor" | "viewer" | "none"`.

## Routing

| Route            | Purpose                                                       |
|-----------------|---------------------------------------------------------------|
| `/`             | Dashboard — list your wheels, create new wheel                |
| `/wheel/:slug`  | Wheel page — edit, spin, history. All real-time via Convex    |

## Convex Functions

### Queries

- `wheels.getBySlug(slug)` — returns wheel doc. Public.
- `wheels.getMyWheels(sessionId)` — returns wheels matching `sessionId` OR authenticated user's `tokenIdentifier`.
- `entries.getByWheel(wheelId)` — returns entries ordered by `order`. Public.
- `spinHistory.getByWheel(wheelId)` — returns last 50 spins descending. Public.

### Mutations

- `wheels.create(name, sessionId)` — generates slug, creates wheel doc. Returns slug.
- `wheels.update(wheelId, {name?, accessLevel?})` — owner/session-holder only.
- `wheels.delete(wheelId)` — owner/session-holder only. Cascades: deletes all entries and spinHistory for the wheel.
- `wheels.claimWheels(sessionId)` — auth required. Claims all unclaimed wheels matching sessionId.
- `entries.add(wheelId, names[])` — owner/session-holder or editable wheel. Bulk add with auto-incrementing `order`.
- `entries.remove(wheelId, entryId)` — same auth check.
- `entries.reorder(wheelId, entryIds[])` — sets `order` from array position.
- `entries.shuffle(wheelId)` — randomizes `order` values.
- `entries.resetHitCounts(wheelId)` — resets all entries to hitCount 0.
- `entries.clear(wheelId)` — deletes all entries for the wheel.
- `spinHistory.recordSpin(wheelId, entryId)` — anyone with at least viewer access. Increments hitCount on the winning entry, writes a spinHistory doc.
- `spinHistory.clear(wheelId)` — owner/session-holder only.

## Client Architecture

### Provider setup

Replace `ClerkProvider` in layout with `ConvexProviderWithClerk`. Convex client created with `NEXT_PUBLIC_CONVEX_URL`.

### Session management

`useSessionId()` hook — reads UUID from localStorage, creates one if missing. Passed to queries/mutations that need it.

### Wheel page (`/wheel/:slug`)

- `useQuery` subscriptions for wheel doc, entries, spinHistory — all reactive/real-time.
- Mutations for all editing operations.
- Optimistic updates on: `entries.add`, `entries.remove`, `spinHistory.recordSpin`.
- UI controls conditionally rendered based on access level derived from `checkWheelAccess` comparison.

### Home page (`/`)

- Query: `wheels.getMyWheels(sessionId)`.
- "New Wheel" button → `wheels.create` mutation → `router.push(/wheel/:slug)`.
- Lists wheels with name, entry count, last updated.

### Claim flow

`useEffect` that watches for sign-in transition: when user goes from signed-out to signed-in, call `wheels.claimWheels(sessionId)`.

## Migration from localStorage

One-time migration on first load:

1. Check for existing `haven-saved-wheels` in localStorage.
2. If found and not yet migrated (check `haven-migrated` flag), create Convex docs via mutations.
3. Set `haven-migrated` flag in localStorage.
4. Clear old localStorage data.

## Slug Generation

8-character alphanumeric string (a-z, 0-9, no ambiguous chars like 0/O, 1/l/I). Generated server-side in `wheels.create`. Collision check with retry — collision probability is negligible at this scale.

## Unchanged

Spin animation, 3D celebration, weighting algorithm (Mario Kart mode), confetti — all stay identical. They operate on the same `WheelEntry` shape, just sourced from Convex instead of local state.
