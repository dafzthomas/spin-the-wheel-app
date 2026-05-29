# Lakebed Rewrite — Design

Rewrite the spin-the-wheel app on top of [Lakebed](https://docs.lakebed.dev/) v0, replacing Next.js + Convex + Clerk + Vercel. Fresh start: no data migration, old Vercel project + Convex deployment torn down only after the lakebed version is verified live.

## Goals

- All current behavior preserved except where lakebed v0 cannot support it.
- One capsule at the repo root. Old source preserved in git history.
- Verified live on a claimed lakebed deploy before any teardown.

## Non-Goals

- Migrating existing wheels or users.
- Preserving the existing `https://` production URL.
- Anything that requires npm packages lakebed v0 doesn't bundle.

## Constraints (Lakebed v0)

| Constraint | Impact |
|---|---|
| Schema fields: `string()`, `boolean()` only | Numbers + timestamps stored as zero-padded / ISO strings |
| No indexes | Fine — small N, full scans acceptable |
| No arbitrary npm | Drop `three`, `canvas-confetti`; reimplement |
| Preact, not React | Components ported; hooks compatible |
| Google sign-in only | Replaces Clerk |
| No CSS files / Tailwind config | Brand colors as JS constants; Tailwind classes inline |
| Single client + server entry | All routes through `client/index.tsx` |

## File Layout

```
server/index.ts          schema + queries + mutations
client/index.tsx         <App>, router, page composition
client/pages/
  Dashboard.tsx          "/" — list wheels, create new
  WheelPage.tsx          "/wheel/:slug" — full spin UI
client/components/
  SpinWheel.tsx          2D canvas wheel (port of existing)
  Confetti.tsx           hand-rolled 2D canvas confetti
  WinnerModal.tsx
  NameList.tsx
  SpinHistory.tsx
  AccessLevelToggle.tsx
  ShareButton.tsx
  HavenLogo.tsx
shared/
  brand.ts               HAVEN_COLORS, segment palette
  weighting.ts           Mario Kart weight formula
  slug.ts                generateSlug, padding helpers
  types.ts               Wheel, Entry, Spin TS types
.env.lakebed.server      empty initially
```

## Data Model

All numeric fields are zero-padded strings so lexicographic sort matches numeric sort.

### `wheels`
- `slug: string()` — 8-char random, used in URL
- `name: string()`
- `ownerId: string()` — `ctx.auth.userId` of creator (guest ID promotes to Google ID on sign-in; we accept this means owners signing into Google get a new identity and lose access to guest-created wheels — this matches the "fresh start" decision)
- `accessLevel: string()` — `"view_and_spin"` | `"editable"`

### `entries`
- `wheelId: string()` — wheels.id
- `name: string()`
- `hitCount: string()` — zero-padded 6 digits, e.g. `"000003"`
- `order: string()` — zero-padded 6 digits

### `spinHistory`
- `wheelId: string()`
- `winnerName: string()`
- `entryId: string()` — empty string if entry was deleted
- `timestamp: string()` — ISO 8601

Lakebed adds `id`, `createdAt`, `updatedAt` automatically.

## Auth Model

- Lakebed gives every browser a stable guest `userId` automatically. This replaces the localStorage `sessionId` UUID we used before — same role, simpler.
- `ctx.auth.userId` is the single owner key. No "claim wheels" flow needed; the guest ID *is* the user ID until they sign in with Google, at which point a new ID is assigned.
- **Trade-off:** guest-created wheels become unreachable after Google sign-in. We accept this for v0 because (a) it's a fresh start with no production users to migrate, and (b) lakebed v0 doesn't expose pre/post-promotion linkage. If lakebed adds identity merging later we can add a claim flow.

## Server Functions

All take `ctx` plus typed positional args. Ownership re-checked inside every mutation that touches existing rows.

### Queries
- `getWheelBySlug(slug)` → wheel or null
- `getMyWheels()` → wheels where `ownerId === ctx.auth.userId`
- `getEntries(wheelId)` → sorted by `order` asc
- `getSpinHistory(wheelId)` → last 50, by `timestamp` desc
- `getAccessLevel(wheelId)` → `"owner" | "editor" | "viewer" | "none"`

### Mutations
- `createWheel(name)` → generates slug, sets owner = caller, returns slug
- `updateWheel(wheelId, patch: { name?, accessLevel? })` — owner only
- `deleteWheel(wheelId)` — owner only; cascades entries + history
- `addEntries(wheelId, names: string[])` — editor or owner
- `removeEntry(entryId)` — editor or owner
- `shuffleEntries(wheelId)` — editor or owner; rewrites `order`
- `resetHitCounts(wheelId)` — owner only
- `clearEntries(wheelId)` — owner only
- `recordSpin(wheelId, entryId)` — anyone with view_and_spin or above; increments hit count, inserts history row
- `undoLastSpin(wheelId)` → returns popped { entryId, winnerName } — owner only; decrements hit count, deletes last history row
- `clearSpinHistory(wheelId)` — owner only

`accessLevel` rules (server-enforced):
- `owner`: caller is `ownerId`
- `editor`: wheel.accessLevel === "editable" and caller is signed in (or guest)
- `viewer`: wheel.accessLevel === "view_and_spin"

## Client

### Routing
```tsx
<Router>
  <Routes>
    <Route path="/" element={<Dashboard />} />
    <Route path="/wheel/:slug" element={<WheelPage />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
</Router>
```

### Wheel rendering — `SpinWheel.tsx`
- 2D `<canvas>` with DPR scaling and ResizeObserver, port of existing component.
- Slice colors from `HAVEN_COLORS` (12-color palette in `shared/brand.ts`).
- Spin: 6000ms, easeOutQuint, 5–9 full rotations + weighted offset; tick flash on segment change; glow drop-shadow during spin.
- Winner determined by pointer angle vs cumulative weights at rest.

### Confetti — `Confetti.tsx`
- Hand-rolled 2D canvas. Particle struct: `{ x, y, vx, vy, rotation, vRot, color, size, shape: 'rect'|'circle'|'tri' }`.
- ~150 particles spawned at viewport center on winner; gravity ~0.3 px/frame²; air drag 0.99; lifespan 2.5–4.5s with fade.
- Fixed-position fullscreen `<canvas>` overlay, removed from DOM after run.
- Replaces the three.js `Celebration3D`. Loses true 3D depth; keeps the burst feel.

### Spin mechanics
- Same Mario Kart weighting formula in `shared/weighting.ts`:
  ```
  gap = maxHits - entry.hitCount
  weight = 1 + gap * 1.8 + pow(gap, 1.4) * 0.5
  ```
- Client picks winner index by random weighted draw, animates wheel to land there, then calls `recordSpin(wheelId, entryId)`. Server is the source of truth for `hitCount`.
- **Note:** weight is computed client-side so animation can target it; server-side `recordSpin` doesn't need the weight, only the resulting entry id. This matches existing app behavior.

### Sharing
- `ShareButton` copies `${origin}/wheel/${slug}` to clipboard, 2s feedback.
- Owner-only `AccessLevelToggle` flips `accessLevel`.

### Undo/redo
- Server `undoLastSpin` returns the popped row.
- Client keeps a `redoStack: { entryId, winnerName }[]` in component state; redo re-calls `recordSpin`.
- Stack lost on page reload (matches existing).

### Inline name editing
- Owner-only: clicking wheel name swaps to `<input>` bound to `updateWheel({ name })` on blur/submit.

## Brand & Styling

- `HAVEN_COLORS` from existing `lib/colors.ts` ported verbatim into `shared/brand.ts` as a `const` map.
- Tailwind classes in JSX. Where the existing app used `var(--haven-blue)`, we use Tailwind arbitrary values: `bg-[#1B4FE0]` etc., or inline `style={{ color: HAVEN_COLORS.blue }}` for non-Tailwind cases.
- Custom display font ("Anybody") loaded via `<link>` injected from `client/index.tsx` if lakebed renders our HTML head; otherwise falls back to system sans-serif. **Open item:** verify whether lakebed exposes a way to inject `<head>` content. If not, we drop the custom font and use a Tailwind-compatible Google font import via CSS-in-JS, or accept system font.

## Deployment Workflow

1. `npx lakebed new spin-the-wheel-app --template todo` in a scratch directory; copy template scaffolding into our repo (preserving git history).
2. Implement schema → queries/mutations → client.
3. `npx lakebed dev` locally; manual + Playwright verification.
4. `npx lakebed deploy` (anonymous) → verify staging URL.
5. `npx lakebed claim` → `npx lakebed deploy` → `npx lakebed domains add spin-the-wheel.lakebed.app` (or chosen subdomain).
6. Manual smoke test on hosted URL.
7. **Only then:** delete Vercel project (`vercel project remove`), tear down Convex deployment, remove `.vercel/`, `.clerk/`, `convex/`, `next.config.ts`, Next.js + Clerk + Convex deps from `package.json`. Commit.

## Risks & Mitigations

- **Lakebed v0 is alpha.** Bugs likely. Mitigation: keep existing app live on Vercel until lakebed deploy is verified.
- **Google-only auth shrinks the user base.** Mitigation: explicit fresh-start decision; no users to lose.
- **Custom fonts may not load.** Mitigation: spec marks it as open item; fall back to system if needed.
- **No npm = no future libraries.** Mitigation: this app is feature-complete; no near-term needs.
- **Local dev DB resets on restart.** Mitigation: matches existing dev experience; not a problem.

## Out of Scope

- Importing old Convex data.
- Preserving `clerk` user IDs.
- Custom domain on `havenengineering.com` (use lakebed-owned subdomain for v1).
- File uploads (not used today).
- Cron / scheduled tasks (not used today).
