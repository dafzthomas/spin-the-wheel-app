# Lakebed Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the spin-the-wheel app on Lakebed v0, replacing Next.js + Convex + Clerk + Vercel.

**Architecture:** Single capsule at the repo root with `server/index.ts`, `client/index.tsx`, `shared/`. Three string-only tables (`wheels`, `entries`, `spinHistory`). Preact client with `<Router>`. 2D canvas wheel + hand-rolled 2D canvas confetti. Google sign-in via lakebed; guest identity owns wheels otherwise.

**Tech Stack:** Lakebed v0, Preact, TypeScript, Tailwind utility classes (inline only).

**Spec:** [`docs/superpowers/specs/2026-05-29-lakebed-rewrite-design.md`](../specs/2026-05-29-lakebed-rewrite-design.md)

---

## File Structure

```
server/index.ts                  schema + queries + mutations
client/index.tsx                 <App>, router, mounts pages
client/pages/Dashboard.tsx       "/" — list/create wheels
client/pages/WheelPage.tsx       "/wheel/:slug" — full spin UI
client/pages/NotFound.tsx        404
client/components/SpinWheel.tsx  2D canvas wheel
client/components/Confetti.tsx   2D canvas confetti overlay
client/components/WinnerModal.tsx
client/components/NameList.tsx
client/components/SpinHistoryList.tsx
client/components/AccessLevelToggle.tsx
client/components/ShareButton.tsx
client/components/HavenLogo.tsx
shared/brand.ts                  HAVEN_COLORS, segment palette + text-on-color map
shared/weighting.ts              Mario Kart weight formula + winner picker
shared/slug.ts                   generateSlug, padNum
shared/types.ts                  Wheel, Entry, Spin, AccessLevel
.env.lakebed.server              empty initially
```

Tasks are ordered so each one leaves the app buildable.

---

## Task 1: Scaffold capsule, archive Next.js code

**Files:**
- Create branch: `feat/lakebed-rewrite`
- Move (don't delete): all current top-level Next.js source into `archive/nextjs/`
- Create: `server/index.ts`, `client/index.tsx`, `shared/`, `.env.lakebed.server` (empty)
- Modify: `package.json`, `tsconfig.json`, `.gitignore`

- [ ] **Step 1: Create feature branch**

```bash
git checkout main
git pull
git checkout -b feat/lakebed-rewrite
```

- [ ] **Step 2: Archive existing Next.js source**

```bash
mkdir -p archive/nextjs
git mv src archive/nextjs/src
git mv convex archive/nextjs/convex
git mv next.config.ts archive/nextjs/next.config.ts
git mv next-env.d.ts archive/nextjs/next-env.d.ts
git mv eslint.config.mjs archive/nextjs/eslint.config.mjs
git mv postcss.config.mjs archive/nextjs/postcss.config.mjs
git mv public archive/nextjs/public
rm -rf .next .vercel .clerk
git rm -r --cached node_modules 2>/dev/null || true
rm -rf node_modules package-lock.json
```

Expected: `git status` shows everything in `archive/nextjs/` and a clean repo root with `archive/`, `docs/`, `.git/`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `tsconfig.json`, `package.json`.

- [ ] **Step 3: Replace package.json**

Write `package.json`:

```json
{
  "name": "spin-the-wheel-app",
  "version": "0.2.0",
  "private": true,
  "scripts": {
    "dev": "lakebed dev",
    "build": "lakebed build",
    "deploy": "lakebed deploy"
  },
  "devDependencies": {
    "lakebed": "latest",
    "typescript": "^5"
  }
}
```

- [ ] **Step 4: Replace tsconfig.json**

Write `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "jsxImportSource": "preact",
    "strict": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"]
  },
  "include": ["server/**/*", "client/**/*", "shared/**/*"],
  "exclude": ["archive", "node_modules"]
}
```

- [ ] **Step 5: Update .gitignore**

Append to `.gitignore`:

```
.lakebed/
.env.lakebed.server
```

- [ ] **Step 6: Install lakebed**

```bash
npm install
npx lakebed --version
```

Expected: prints a version number.

- [ ] **Step 7: Create empty entry files**

Write `server/index.ts`:

```ts
import { capsule } from "lakebed/server";

export default capsule({
  schema: {},
  queries: {},
  mutations: {}
});
```

Write `client/index.tsx`:

```tsx
export function App() {
  return <main className="p-8 text-white bg-black min-h-screen">Lakebed boot OK</main>;
}
```

Write `.env.lakebed.server` (empty file):

```
```

- [ ] **Step 8: Verify dev server boots**

```bash
npx lakebed dev --port 3000 &
sleep 3
curl -s http://localhost:3000 | head -1
kill %1
```

Expected: HTML response, no crash.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold lakebed capsule, archive next.js source"
```

---

## Task 2: Shared brand + types + helpers

**Files:**
- Create: `shared/brand.ts`, `shared/types.ts`, `shared/slug.ts`, `shared/weighting.ts`

- [ ] **Step 1: Write `shared/brand.ts`**

```ts
export const HAVEN_COLORS = {
  blue: "#0076b8",
  navy: "#1d3e73",
  orange: "#f88a30",
  gold: "#ffcf33",
  teal: "#4ac5bc",
  red: "#e0004d",
  lightBlue: "#80bde0",
  cyan: "#c0e8ff",
  amber: "#ffbb13",
  deepBlue: "#005180",
  midBlue: "#007cc2",
  darkBlue: "#006299",
} as const;

const SEGMENT_COLORS = [
  "#0076b8", "#f88a30", "#1d3e73", "#ffcf33",
  "#4ac5bc", "#007cc2", "#e0004d", "#80bde0",
  "#ffbb13", "#005180", "#c0e8ff", "#006299",
];

const TEXT_ON_COLOR: Record<string, string> = {
  "#0076b8": "#ffffff", "#1d3e73": "#ffffff", "#f88a30": "#262626",
  "#007cc2": "#ffffff", "#ffcf33": "#262626", "#006299": "#ffffff",
  "#80bde0": "#262626", "#ffbb13": "#262626", "#005180": "#ffffff",
  "#4ac5bc": "#262626", "#e0004d": "#ffffff", "#c0e8ff": "#1d3e73",
};

export function getSegmentColor(index: number): string {
  return SEGMENT_COLORS[index % SEGMENT_COLORS.length];
}

export function getTextColor(bgColor: string): string {
  return TEXT_ON_COLOR[bgColor] ?? "#ffffff";
}
```

- [ ] **Step 2: Write `shared/types.ts`**

```ts
export type AccessLevel = "view_and_spin" | "editable";

export type Wheel = {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  accessLevel: AccessLevel;
  createdAt: string;
  updatedAt: string;
};

export type Entry = {
  id: string;
  wheelId: string;
  name: string;
  hitCount: number;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type Spin = {
  id: string;
  wheelId: string;
  winnerName: string;
  entryId: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
};

export type AccessRole = "owner" | "editor" | "viewer" | "none";
```

- [ ] **Step 3: Write `shared/slug.ts`**

```ts
const ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

export function generateSlug(): string {
  let s = "";
  for (let i = 0; i < 8; i++) {
    s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return s;
}

export function padNum(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, "0");
}

export function unpadNum(s: string): number {
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : 0;
}
```

- [ ] **Step 4: Write `shared/weighting.ts`**

```ts
export interface WheelEntry {
  id: string;
  name: string;
  hitCount: number;
}

export function computeWeights(entries: WheelEntry[]): number[] {
  if (entries.length === 0) return [];
  if (entries.length === 1) return [1];

  const maxHits = Math.max(...entries.map((e) => e.hitCount));

  const rawWeights = entries.map((entry) => {
    const gap = maxHits - entry.hitCount;
    return 1 + gap * 1.8 + Math.pow(gap, 1.4) * 0.5;
  });

  const total = rawWeights.reduce((a, b) => a + b, 0);
  return rawWeights.map((w) => w / total);
}

export function pickWinnerIndex(weights: number[], r: number): number {
  let cum = 0;
  for (let i = 0; i < weights.length; i++) {
    cum += weights[i];
    if (r < cum) return i;
  }
  return weights.length - 1;
}

export function pickWinnerByAngle(weights: number[], finalAngle: number): number {
  const TAU = Math.PI * 2;
  const norm = ((finalAngle % TAU) + TAU) % TAU;
  const pointerAngle = (TAU - norm) % TAU;
  let cumulative = 0;
  for (let i = 0; i < weights.length; i++) {
    cumulative += weights[i] * TAU;
    if (pointerAngle < cumulative) return i;
  }
  return weights.length - 1;
}
```

- [ ] **Step 5: Verify TS compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add shared/
git commit -m "feat: shared brand, types, slug, weighting helpers"
```

---

## Task 3: Server schema + access helpers

**Files:**
- Modify: `server/index.ts`

- [ ] **Step 1: Add schema and access helper**

Replace `server/index.ts`:

```ts
import { capsule, mutation, query, string, table } from "lakebed/server";
import {
  generateSlug,
  padNum,
  unpadNum,
} from "../shared/slug";
import type { AccessRole, Wheel, Entry, Spin, AccessLevel } from "../shared/types";

type Ctx = Parameters<Parameters<typeof query>[0]>[0];

function roleFor(ctx: Ctx, wheel: { ownerId: string; accessLevel: string } | null): AccessRole {
  if (!wheel) return "none";
  if (wheel.ownerId === ctx.auth.userId) return "owner";
  if (wheel.accessLevel === "editable") return "editor";
  if (wheel.accessLevel === "view_and_spin") return "viewer";
  return "none";
}

function rowToWheel(row: any): Wheel {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    ownerId: row.ownerId,
    accessLevel: row.accessLevel as AccessLevel,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToEntry(row: any): Entry {
  return {
    id: row.id,
    wheelId: row.wheelId,
    name: row.name,
    hitCount: unpadNum(row.hitCount),
    order: unpadNum(row.order),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToSpin(row: any): Spin {
  return {
    id: row.id,
    wheelId: row.wheelId,
    winnerName: row.winnerName,
    entryId: row.entryId,
    timestamp: row.timestamp,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export default capsule({
  schema: {
    wheels: table({
      slug: string(),
      name: string(),
      ownerId: string(),
      accessLevel: string(),
    }),
    entries: table({
      wheelId: string(),
      name: string(),
      hitCount: string(),
      order: string(),
    }),
    spinHistory: table({
      wheelId: string(),
      winnerName: string(),
      entryId: string(),
      timestamp: string(),
    }),
  },
  queries: {},
  mutations: {},
});
```

- [ ] **Step 2: Verify typecheck**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Verify dev boots**

```bash
npx lakebed dev --port 3000 &
sleep 3
curl -s http://localhost:3000 -o /dev/null -w "%{http_code}\n"
kill %1
```

Expected: `200`.

- [ ] **Step 4: Commit**

```bash
git add server/index.ts
git commit -m "feat: define schema (wheels, entries, spinHistory)"
```

---

## Task 4: Wheel queries + create/update/delete mutations

**Files:**
- Modify: `server/index.ts` (queries + mutations objects)

- [ ] **Step 1: Add wheel queries**

Inside the `queries:` block in `server/index.ts`:

```ts
queries: {
  getWheelBySlug: query((ctx, slug: string) => {
    const rows = ctx.db.wheels.where("slug", slug).all();
    return rows[0] ? rowToWheel(rows[0]) : null;
  }),

  getMyWheels: query((ctx) => {
    const rows = ctx.db.wheels.where("ownerId", ctx.auth.userId).orderBy("createdAt", "desc").all();
    return rows.map(rowToWheel);
  }),

  getAccessLevel: query((ctx, wheelId: string): AccessRole => {
    const w = ctx.db.wheels.get(wheelId);
    return roleFor(ctx, w);
  }),
},
```

- [ ] **Step 2: Add wheel mutations**

Inside the `mutations:` block:

```ts
mutations: {
  createWheel: mutation((ctx, name: string): string => {
    const trimmed = name.trim().slice(0, 80);
    const safeName = trimmed || "Untitled wheel";
    let slug = generateSlug();
    for (let i = 0; i < 5; i++) {
      const exists = ctx.db.wheels.where("slug", slug).all().length > 0;
      if (!exists) break;
      slug = generateSlug();
    }
    ctx.db.wheels.insert({
      slug,
      name: safeName,
      ownerId: ctx.auth.userId,
      accessLevel: "view_and_spin",
    });
    return slug;
  }),

  updateWheel: mutation((ctx, wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }) => {
    const w = ctx.db.wheels.get(wheelId);
    if (!w || w.ownerId !== ctx.auth.userId) return;
    const next: { name?: string; accessLevel?: string } = {};
    if (typeof patch.name === "string") {
      const t = patch.name.trim().slice(0, 80);
      if (t) next.name = t;
    }
    if (patch.accessLevel === "view_and_spin" || patch.accessLevel === "editable") {
      next.accessLevel = patch.accessLevel;
    }
    if (Object.keys(next).length === 0) return;
    ctx.db.wheels.update(wheelId, next);
  }),

  deleteWheel: mutation((ctx, wheelId: string) => {
    const w = ctx.db.wheels.get(wheelId);
    if (!w || w.ownerId !== ctx.auth.userId) return;
    for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
      ctx.db.entries.delete(e.id);
    }
    for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
      ctx.db.spinHistory.delete(h.id);
    }
    ctx.db.wheels.delete(wheelId);
  }),
},
```

- [ ] **Step 3: Typecheck and boot**

```bash
npx tsc --noEmit
npx lakebed dev --port 3000 &
sleep 3
kill %1
```

Expected: no errors, server boots.

- [ ] **Step 4: Commit**

```bash
git add server/index.ts
git commit -m "feat: wheel queries + create/update/delete mutations"
```

---

## Task 5: Entry queries + mutations

**Files:**
- Modify: `server/index.ts`

- [ ] **Step 1: Add entry queries**

Add inside `queries:`:

```ts
getEntries: query((ctx, wheelId: string) => {
  const rows = ctx.db.entries.where("wheelId", wheelId).orderBy("order", "asc").all();
  return rows.map(rowToEntry);
}),
```

- [ ] **Step 2: Add helper for editor-or-owner check**

Above the `export default capsule({` add:

```ts
function canEdit(ctx: Ctx, wheelId: string): { wheel: any; ok: boolean } {
  const w = ctx.db.wheels.get(wheelId);
  if (!w) return { wheel: null, ok: false };
  if (w.ownerId === ctx.auth.userId) return { wheel: w, ok: true };
  return { wheel: w, ok: w.accessLevel === "editable" };
}

function isOwner(ctx: Ctx, wheelId: string): boolean {
  const w = ctx.db.wheels.get(wheelId);
  return !!w && w.ownerId === ctx.auth.userId;
}
```

- [ ] **Step 3: Add entry mutations**

Add inside `mutations:`:

```ts
addEntries: mutation((ctx, wheelId: string, names: string[]) => {
  const { ok } = canEdit(ctx, wheelId);
  if (!ok) return;
  const existing = ctx.db.entries.where("wheelId", wheelId).all();
  let nextOrder = existing.length;
  for (const raw of names) {
    const n = raw.trim().slice(0, 60);
    if (!n) continue;
    ctx.db.entries.insert({
      wheelId,
      name: n,
      hitCount: padNum(0),
      order: padNum(nextOrder++),
    });
  }
}),

removeEntry: mutation((ctx, entryId: string) => {
  const e = ctx.db.entries.get(entryId);
  if (!e) return;
  const { ok } = canEdit(ctx, e.wheelId);
  if (!ok) return;
  ctx.db.entries.delete(entryId);
}),

shuffleEntries: mutation((ctx, wheelId: string) => {
  const { ok } = canEdit(ctx, wheelId);
  if (!ok) return;
  const rows = ctx.db.entries.where("wheelId", wheelId).all();
  const shuffled = [...rows];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  shuffled.forEach((row, idx) => {
    ctx.db.entries.update(row.id, { order: padNum(idx) });
  });
}),

resetHitCounts: mutation((ctx, wheelId: string) => {
  if (!isOwner(ctx, wheelId)) return;
  for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
    ctx.db.entries.update(e.id, { hitCount: padNum(0) });
  }
}),

clearEntries: mutation((ctx, wheelId: string) => {
  if (!isOwner(ctx, wheelId)) return;
  for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
    ctx.db.entries.delete(e.id);
  }
}),
```

- [ ] **Step 4: Typecheck and commit**

```bash
npx tsc --noEmit
git add server/index.ts
git commit -m "feat: entry queries + mutations (add/remove/shuffle/reset/clear)"
```

---

## Task 6: Spin history queries + mutations

**Files:**
- Modify: `server/index.ts`

- [ ] **Step 1: Add spin history query**

Add inside `queries:`:

```ts
getSpinHistory: query((ctx, wheelId: string) => {
  const rows = ctx.db.spinHistory
    .where("wheelId", wheelId)
    .orderBy("timestamp", "desc")
    .limit(50)
    .all();
  return rows.map(rowToSpin);
}),
```

- [ ] **Step 2: Add spin history mutations**

Add inside `mutations:`:

```ts
recordSpin: mutation((ctx, wheelId: string, entryId: string) => {
  const w = ctx.db.wheels.get(wheelId);
  if (!w) return;
  const role = roleFor(ctx, w);
  if (role === "none") return;
  const entry = ctx.db.entries.get(entryId);
  if (!entry || entry.wheelId !== wheelId) return;
  const winnerName = entry.name;
  const newCount = unpadNum(entry.hitCount) + 1;
  ctx.db.entries.update(entryId, { hitCount: padNum(newCount) });
  ctx.db.spinHistory.insert({
    wheelId,
    winnerName,
    entryId,
    timestamp: new Date().toISOString(),
  });
}),

undoLastSpin: mutation((ctx, wheelId: string): { entryId: string; winnerName: string } | null => {
  if (!isOwner(ctx, wheelId)) return null;
  const last = ctx.db.spinHistory
    .where("wheelId", wheelId)
    .orderBy("timestamp", "desc")
    .limit(1)
    .all();
  if (last.length === 0) return null;
  const row = last[0];
  ctx.db.spinHistory.delete(row.id);
  if (row.entryId) {
    const e = ctx.db.entries.get(row.entryId);
    if (e) {
      const newCount = Math.max(0, unpadNum(e.hitCount) - 1);
      ctx.db.entries.update(e.id, { hitCount: padNum(newCount) });
    }
  }
  return { entryId: row.entryId, winnerName: row.winnerName };
}),

clearSpinHistory: mutation((ctx, wheelId: string) => {
  if (!isOwner(ctx, wheelId)) return;
  for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
    ctx.db.spinHistory.delete(h.id);
  }
}),
```

- [ ] **Step 3: Typecheck and commit**

```bash
npx tsc --noEmit
git add server/index.ts
git commit -m "feat: spin history queries + mutations (record/undo/clear)"
```

---

## Task 7: Client router + auth bar + Dashboard skeleton

**Files:**
- Replace: `client/index.tsx`
- Create: `client/pages/Dashboard.tsx`, `client/pages/WheelPage.tsx`, `client/pages/NotFound.tsx`, `client/components/HavenLogo.tsx`

- [ ] **Step 1: Write `client/components/HavenLogo.tsx`**

```tsx
import { HAVEN_COLORS } from "../../shared/brand";

export function HavenLogo({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-lg font-bold"
      style={{
        width: size,
        height: size,
        background: HAVEN_COLORS.blue,
        color: "white",
      }}
    >
      H
    </span>
  );
}
```

- [ ] **Step 2: Write `client/pages/NotFound.tsx`**

```tsx
import { Link } from "lakebed/client";

export function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white">
      <h1 className="text-3xl font-bold">Not found</h1>
      <Link to="/" className="text-blue-600 underline">Go home</Link>
    </main>
  );
}
```

- [ ] **Step 3: Write `client/pages/Dashboard.tsx`** (skeleton — full impl in Task 9)

```tsx
export function Dashboard() {
  return <main className="p-8">Dashboard (todo)</main>;
}
```

- [ ] **Step 4: Write `client/pages/WheelPage.tsx`** (skeleton)

```tsx
import { useParams } from "lakebed/client";

export function WheelPage() {
  const { slug } = useParams<{ slug: string }>();
  return <main className="p-8">Wheel: {slug} (todo)</main>;
}
```

- [ ] **Step 5: Replace `client/index.tsx`**

```tsx
import {
  Link,
  Route,
  Router,
  Routes,
  SignInWithGoogle,
  signOut,
  useAuth,
} from "lakebed/client";
import { Dashboard } from "./pages/Dashboard";
import { WheelPage } from "./pages/WheelPage";
import { NotFound } from "./pages/NotFound";
import { HavenLogo } from "./components/HavenLogo";

function AuthBar() {
  const auth = useAuth();
  if (auth.isLoading) {
    return <span className="text-sm text-neutral-500">…</span>;
  }
  if (auth.isGuest) {
    return <SignInWithGoogle className="text-sm border border-neutral-300 rounded px-3 py-1.5" />;
  }
  return (
    <button
      type="button"
      onClick={() => signOut()}
      className="inline-flex items-center gap-2 text-sm border border-neutral-300 rounded px-3 py-1.5"
    >
      {auth.picture ? (
        <img alt="" src={auth.picture} referrerPolicy="no-referrer" className="h-6 w-6 rounded-full" />
      ) : null}
      Sign out {auth.displayName}
    </button>
  );
}

export function App() {
  return (
    <Router>
      <div className="min-h-screen bg-white text-neutral-900 flex flex-col">
        <header className="flex items-center justify-between px-6 py-4 border-b border-neutral-200">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <HavenLogo />
            Spin the Wheel
          </Link>
          <AuthBar />
        </header>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/wheel/:slug" element={<WheelPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </Router>
  );
}
```

- [ ] **Step 6: Boot and visit**

```bash
npx lakebed dev --port 3000 &
sleep 3
curl -s http://localhost:3000 | head -1
kill %1
```

Expected: HTML response.

- [ ] **Step 7: Commit**

```bash
git add client/
git commit -m "feat: client router skeleton with auth bar + page stubs"
```

---

## Task 8: Dashboard — list + create + delete wheels

**Files:**
- Replace: `client/pages/Dashboard.tsx`

- [ ] **Step 1: Write Dashboard**

```tsx
import { useState } from "preact/hooks";
import { Link, useMutation, useQuery, useNavigate } from "lakebed/client";
import type { Wheel } from "../../shared/types";

export function Dashboard() {
  const wheels = useQuery<Wheel[]>("getMyWheels") ?? [];
  const createWheel = useMutation<[name: string], string>("createWheel");
  const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  async function onCreate(e: Event) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const trimmed = name.trim() || "New wheel";
      const slug = await createWheel(trimmed);
      setName("");
      if (slug) navigate(`/wheel/${slug}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-10 w-full">
      <h1 className="text-2xl font-semibold mb-6">Your wheels</h1>

      <form onSubmit={onCreate} className="flex gap-2 mb-8">
        <input
          value={name}
          onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
          placeholder="Wheel name"
          className="flex-1 border border-neutral-300 rounded px-3 py-2"
        />
        <button
          type="submit"
          disabled={creating}
          className="bg-[#0076b8] text-white rounded px-4 py-2 font-medium disabled:opacity-50"
        >
          New wheel
        </button>
      </form>

      {wheels.length === 0 ? (
        <p className="text-neutral-500">No wheels yet. Create one above.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded">
          {wheels.map((w) => (
            <li key={w.id} className="flex items-center justify-between px-4 py-3">
              <Link to={`/wheel/${w.slug}`} className="font-medium hover:underline">{w.name}</Link>
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete "${w.name}"?`)) void deleteWheel(w.id);
                }}
                className="text-sm text-red-600 hover:underline"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Manual smoke test**

```bash
npx lakebed dev --port 3000
```

In a browser: open http://localhost:3000, create a wheel, see it appear, navigate to its URL, return, delete it.

- [ ] **Step 3: Commit**

```bash
git add client/pages/Dashboard.tsx
git commit -m "feat: dashboard — list/create/delete wheels"
```

---

## Task 9: SpinWheel component (2D canvas)

**Files:**
- Create: `client/components/SpinWheel.tsx`

- [ ] **Step 1: Write SpinWheel**

```tsx
import { useEffect, useRef, useState } from "preact/hooks";
import { computeWeights, pickWinnerByAngle, type WheelEntry } from "../../shared/weighting";
import { getSegmentColor, getTextColor } from "../../shared/brand";

const SPIN_DURATION = 6000;
const MIN_ROTATIONS = 5;
const MAX_ROTATIONS = 9;

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export type SpinWheelProps = {
  entries: WheelEntry[];
  spinning: boolean;
  onSpinStart: () => void;
  onSpinEnd: (winner: WheelEntry) => void;
  canSpin: boolean;
};

export function SpinWheel({ entries, spinning, onSpinStart, onSpinEnd, canSpin }: SpinWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);
  const animRef = useRef(0);
  const entriesRef = useRef(entries);
  const onEndRef = useRef(onSpinEnd);
  const weightsRef = useRef<number[]>(entries.length ? computeWeights(entries) : []);
  const [size, setSize] = useState(400);

  useEffect(() => {
    entriesRef.current = entries;
    onEndRef.current = onSpinEnd;
    weightsRef.current = entries.length ? computeWeights(entries) : [];
  });

  function draw(ctx: CanvasRenderingContext2D, s: number, angle: number) {
    const cx = s / 2, cy = s / 2, radius = s / 2 - 12;
    const list = entriesRef.current;
    const weights = weightsRef.current;
    ctx.clearRect(0, 0, s, s);

    if (list.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#e5f1f8";
      ctx.fill();
      ctx.strokeStyle = "#0076b8";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0076b8";
      ctx.font = `650 ${s * 0.04}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Add names to spin!", cx, cy);
      return;
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    let start = 0;
    for (let i = 0; i < list.length; i++) {
      const sweep = weights[i] * Math.PI * 2;
      const color = getSegmentColor(i);
      const tcolor = getTextColor(color);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, start + sweep);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      const mid = start + sweep / 2;
      ctx.rotate(mid);
      const abs = angle + mid;
      const norm = ((abs % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const flipped = norm > Math.PI / 2 && norm < (Math.PI * 3) / 2;
      if (flipped) ctx.rotate(Math.PI);
      const fontSize = Math.min(s * 0.033, Math.max(11, (sweep * radius * 0.35) / list[i].name.length));
      ctx.font = `650 ${fontSize}px sans-serif`;
      ctx.fillStyle = tcolor;
      ctx.textBaseline = "middle";
      let name = list[i].name;
      const maxW = radius * 0.45;
      while (ctx.measureText(name).width > maxW && name.length > 3) name = name.slice(0, -1);
      if (name !== list[i].name) name += "…";
      if (flipped) {
        ctx.textAlign = "left";
        ctx.fillText(name, -(radius - 24), 0);
      } else {
        ctx.textAlign = "right";
        ctx.fillText(name, radius - 24, 0);
      }
      ctx.restore();
      start += sweep;
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "#1d3e73";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#1d3e73";
    ctx.lineWidth = 4;
    ctx.stroke();

    const pointerH = s * 0.07;
    const pointerW = pointerH * 0.55;
    ctx.save();
    ctx.translate(cx + radius + 2, cy);
    ctx.beginPath();
    ctx.moveTo(-pointerH, 0);
    ctx.lineTo(pointerW * 0.3, -pointerW);
    ctx.lineTo(pointerW * 0.3, pointerW);
    ctx.closePath();
    ctx.fillStyle = "#e0004d";
    ctx.fill();
    ctx.restore();
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;
    const update = () => {
      const rect = container.getBoundingClientRect();
      const s = Math.min(rect.width, rect.height || rect.width, 600);
      setSize(s);
      const dpr = window.devicePixelRatio || 1;
      canvas.width = s * dpr;
      canvas.height = s * dpr;
      canvas.style.width = `${s}px`;
      canvas.style.height = `${s}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(ctx, s, angleRef.current);
      }
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(container);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (spinning) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, size, angleRef.current);
  }, [entries, size, spinning]);

  function spin() {
    if (spinning || !canSpin || entries.length === 0) return;
    onSpinStart();
    const weights = weightsRef.current;
    const target = Math.random();
    let cum = 0;
    let winnerIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      cum += weights[i];
      if (target < cum) { winnerIdx = i; break; }
    }

    let segStart = 0;
    for (let i = 0; i < winnerIdx; i++) segStart += weights[i] * Math.PI * 2;
    const sweep = weights[winnerIdx] * Math.PI * 2;
    const segMid = segStart + sweep / 2;
    const rotations = MIN_ROTATIONS + Math.random() * (MAX_ROTATIONS - MIN_ROTATIONS);
    const startAngle = angleRef.current;
    const finalAngle = rotations * Math.PI * 2 + (Math.PI * 2 - segMid);
    const totalDelta = finalAngle - (startAngle % (Math.PI * 2));

    const t0 = performance.now();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;

    function step(now: number) {
      const t = Math.min(1, (now - t0) / SPIN_DURATION);
      const eased = easeOutQuint(t);
      const angle = startAngle + totalDelta * eased;
      angleRef.current = angle;
      draw(ctx!, size, angle);
      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        const idx = pickWinnerByAngle(weightsRef.current, angle);
        onEndRef.current(entriesRef.current[idx]);
      }
    }
    animRef.current = requestAnimationFrame(step);
  }

  useEffect(() => () => cancelAnimationFrame(animRef.current), []);

  return (
    <div className="w-full aspect-square max-w-[600px] mx-auto relative select-none">
      <canvas
        ref={canvasRef}
        onClick={spin}
        className={canSpin && !spinning && entries.length > 0 ? "cursor-pointer" : "cursor-default"}
      />
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add client/components/SpinWheel.tsx
git commit -m "feat: SpinWheel 2D canvas component (port of next.js version)"
```

---

## Task 10: Confetti component (2D canvas)

**Files:**
- Create: `client/components/Confetti.tsx`

- [ ] **Step 1: Write Confetti**

```tsx
import { useEffect, useRef } from "preact/hooks";
import { HAVEN_COLORS } from "../../shared/brand";

const COLORS = Object.values(HAVEN_COLORS);

type Particle = {
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vRot: number;
  color: string; size: number;
  shape: "rect" | "circle" | "tri";
  life: number; maxLife: number;
};

export type ConfettiProps = { run: boolean; onDone: () => void };

export function Confetti({ run, onDone }: ConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef(0);

  useEffect(() => {
    if (!run) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w / 2, cy = h / 2;
    const particles: Particle[] = [];
    for (let i = 0; i < 150; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 6 + Math.random() * 10;
      const maxLife = 2500 + Math.random() * 2000;
      const shape = (["rect", "circle", "tri"] as const)[Math.floor(Math.random() * 3)];
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        size: 6 + Math.random() * 8,
        shape,
        life: 0,
        maxLife,
      });
    }

    const t0 = performance.now();
    let last = t0;

    function frame(now: number) {
      const dt = Math.min(50, now - last);
      last = now;
      ctx!.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        alive++;
        p.vy += 0.3 * (dt / 16.67);
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx * (dt / 16.67);
        p.y += p.vy * (dt / 16.67);
        p.rot += p.vRot * (dt / 16.67);
        const fade = 1 - p.life / p.maxLife;
        ctx!.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx!.fillStyle = p.color;
        ctx!.save();
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.rot);
        if (p.shape === "rect") {
          ctx!.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === "circle") {
          ctx!.beginPath();
          ctx!.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx!.fill();
        } else {
          ctx!.beginPath();
          ctx!.moveTo(0, -p.size / 2);
          ctx!.lineTo(p.size / 2, p.size / 2);
          ctx!.lineTo(-p.size / 2, p.size / 2);
          ctx!.closePath();
          ctx!.fill();
        }
        ctx!.restore();
      }
      ctx!.globalAlpha = 1;
      if (alive > 0 && now - t0 < 5000) {
        animRef.current = requestAnimationFrame(frame);
      } else {
        onDone();
      }
    }

    animRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animRef.current);
  }, [run, onDone]);

  if (!run) return null;
  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-40"
    />
  );
}
```

- [ ] **Step 2: Typecheck and commit**

```bash
npx tsc --noEmit
git add client/components/Confetti.tsx
git commit -m "feat: 2D canvas confetti overlay"
```

---

## Task 11: WinnerModal + ShareButton + AccessLevelToggle

**Files:**
- Create: `client/components/WinnerModal.tsx`, `client/components/ShareButton.tsx`, `client/components/AccessLevelToggle.tsx`

- [ ] **Step 1: Write WinnerModal**

```tsx
import type { WheelEntry } from "../../shared/weighting";

export type WinnerModalProps = {
  winner: WheelEntry | null;
  hitCount: number;
  canRemove: boolean;
  onSpinAgain: () => void;
  onRemoveAndSpin: () => void;
  onClose: () => void;
};

export function WinnerModal({
  winner, hitCount, canRemove, onSpinAgain, onRemoveAndSpin, onClose,
}: WinnerModalProps) {
  if (!winner) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-br from-[#0076b8] to-[#1d3e73] text-white">
          <p className="text-sm uppercase tracking-wide opacity-80">Winner</p>
          <p className="text-3xl font-bold mt-1 break-words">{winner.name}</p>
          <p className="text-sm opacity-80 mt-1">Selected {hitCount} time{hitCount === 1 ? "" : "s"}</p>
        </div>
        <div className="p-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={onSpinAgain}
            className="w-full bg-[#0076b8] text-white font-medium rounded px-4 py-2"
          >
            Spin again
          </button>
          {canRemove ? (
            <button
              type="button"
              onClick={onRemoveAndSpin}
              className="w-full border border-neutral-300 rounded px-4 py-2"
            >
              Remove & spin
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="w-full text-neutral-500 px-4 py-2"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write ShareButton**

```tsx
import { useState } from "preact/hooks";

export function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}/wheel/${slug}`;
        try { await navigator.clipboard.writeText(url); } catch { /* noop */ }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="text-sm border border-neutral-300 rounded px-3 py-1.5"
    >
      {copied ? "Copied!" : "Share"}
    </button>
  );
}
```

- [ ] **Step 3: Write AccessLevelToggle**

```tsx
import type { AccessLevel } from "../../shared/types";

export type AccessLevelToggleProps = {
  value: AccessLevel;
  onChange: (next: AccessLevel) => void;
};

export function AccessLevelToggle({ value, onChange }: AccessLevelToggleProps) {
  return (
    <div className="inline-flex border border-neutral-300 rounded overflow-hidden text-sm">
      <button
        type="button"
        onClick={() => onChange("view_and_spin")}
        className={
          "px-3 py-1.5 " +
          (value === "view_and_spin" ? "bg-[#0076b8] text-white" : "bg-white text-neutral-700")
        }
      >
        Spin only
      </button>
      <button
        type="button"
        onClick={() => onChange("editable")}
        className={
          "px-3 py-1.5 " +
          (value === "editable" ? "bg-[#0076b8] text-white" : "bg-white text-neutral-700")
        }
      >
        Editable
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Typecheck and commit**

```bash
npx tsc --noEmit
git add client/components/
git commit -m "feat: WinnerModal, ShareButton, AccessLevelToggle"
```

---

## Task 12: NameList + SpinHistoryList

**Files:**
- Create: `client/components/NameList.tsx`, `client/components/SpinHistoryList.tsx`

- [ ] **Step 1: Write NameList**

```tsx
import { useState } from "preact/hooks";
import type { Entry } from "../../shared/types";

export type NameListProps = {
  entries: Entry[];
  canEdit: boolean;
  isOwner: boolean;
  onAdd: (names: string[]) => void;
  onRemove: (entryId: string) => void;
  onShuffle: () => void;
  onResetHits: () => void;
  onClear: () => void;
};

export function NameList({
  entries, canEdit, isOwner, onAdd, onRemove, onShuffle, onResetHits, onClear,
}: NameListProps) {
  const [text, setText] = useState("");

  function submit(e: Event) {
    e.preventDefault();
    const lines = text.split(/[\n,]/g).map((s) => s.trim()).filter(Boolean);
    if (lines.length === 0) return;
    onAdd(lines);
    setText("");
  }

  return (
    <section className="border border-neutral-200 rounded-lg p-4">
      <header className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Participants ({entries.length})</h2>
        {canEdit ? (
          <button type="button" onClick={onShuffle} className="text-sm text-[#0076b8]">Shuffle</button>
        ) : null}
      </header>

      {canEdit ? (
        <form onSubmit={submit} className="mb-3 flex flex-col gap-2">
          <textarea
            value={text}
            onInput={(e) => setText((e.currentTarget as HTMLTextAreaElement).value)}
            placeholder="Add names (one per line or comma-separated)"
            rows={2}
            className="w-full border border-neutral-300 rounded px-2 py-1 text-sm"
          />
          <button type="submit" className="self-end bg-[#0076b8] text-white rounded px-3 py-1.5 text-sm">
            Add
          </button>
        </form>
      ) : null}

      <ul className="divide-y divide-neutral-100">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center justify-between py-1.5 text-sm">
            <span>
              {e.name}
              {e.hitCount > 0 ? <span className="ml-2 text-xs text-neutral-500">×{e.hitCount}</span> : null}
            </span>
            {canEdit ? (
              <button
                type="button"
                onClick={() => onRemove(e.id)}
                className="text-xs text-red-600"
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <div className="flex gap-3 pt-3 mt-3 border-t border-neutral-200 text-xs">
          <button type="button" onClick={onResetHits} className="text-neutral-600">Reset scores</button>
          <button
            type="button"
            onClick={() => { if (confirm("Remove all names?")) onClear(); }}
            className="text-red-600"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </section>
  );
}
```

- [ ] **Step 2: Write SpinHistoryList**

```tsx
import type { Spin } from "../../shared/types";

export type SpinHistoryListProps = {
  spins: Spin[];
  isOwner: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
};

export function SpinHistoryList({
  spins, isOwner, canUndo, canRedo, onUndo, onRedo, onClear,
}: SpinHistoryListProps) {
  return (
    <section className="border border-neutral-200 rounded-lg p-4">
      <header className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">History</h2>
        {isOwner ? (
          <div className="flex gap-2 text-xs">
            <button type="button" disabled={!canUndo} onClick={onUndo} className="disabled:opacity-30">Undo</button>
            <button type="button" disabled={!canRedo} onClick={onRedo} className="disabled:opacity-30">Redo</button>
            <button
              type="button"
              onClick={() => { if (confirm("Clear all history?")) onClear(); }}
              className="text-red-600"
            >
              Clear
            </button>
          </div>
        ) : null}
      </header>
      {spins.length === 0 ? (
        <p className="text-xs text-neutral-500">No spins yet.</p>
      ) : (
        <ul className="text-sm space-y-1 max-h-72 overflow-y-auto">
          {spins.map((s, i) => (
            <li key={s.id} className="flex justify-between">
              <span>#{spins.length - i} {s.winnerName}</span>
              <span className="text-xs text-neutral-500">{new Date(s.timestamp).toLocaleTimeString()}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

- [ ] **Step 3: Typecheck and commit**

```bash
npx tsc --noEmit
git add client/components/
git commit -m "feat: NameList and SpinHistoryList components"
```

---

## Task 13: WheelPage — wire it all together

**Files:**
- Replace: `client/pages/WheelPage.tsx`

- [ ] **Step 1: Write WheelPage**

```tsx
import { useState, useMemo } from "preact/hooks";
import { Link, useMutation, useParams, useQuery } from "lakebed/client";
import type { AccessLevel, AccessRole, Entry, Spin, Wheel } from "../../shared/types";
import type { WheelEntry } from "../../shared/weighting";
import { SpinWheel } from "../components/SpinWheel";
import { Confetti } from "../components/Confetti";
import { WinnerModal } from "../components/WinnerModal";
import { NameList } from "../components/NameList";
import { SpinHistoryList } from "../components/SpinHistoryList";
import { ShareButton } from "../components/ShareButton";
import { AccessLevelToggle } from "../components/AccessLevelToggle";

export function WheelPage() {
  const { slug } = useParams<{ slug: string }>();
  const wheel = useQuery<Wheel | null>("getWheelBySlug", slug);
  const role = useQuery<AccessRole>("getAccessLevel", wheel?.id ?? "");
  const entries = useQuery<Entry[]>("getEntries", wheel?.id ?? "") ?? [];
  const spins = useQuery<Spin[]>("getSpinHistory", wheel?.id ?? "") ?? [];

  const updateWheel = useMutation<[wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }], void>("updateWheel");
  const addEntries = useMutation<[wheelId: string, names: string[]], void>("addEntries");
  const removeEntry = useMutation<[entryId: string], void>("removeEntry");
  const shuffleEntries = useMutation<[wheelId: string], void>("shuffleEntries");
  const resetHitCounts = useMutation<[wheelId: string], void>("resetHitCounts");
  const clearEntries = useMutation<[wheelId: string], void>("clearEntries");
  const recordSpin = useMutation<[wheelId: string, entryId: string], void>("recordSpin");
  const undoLastSpin = useMutation<[wheelId: string], { entryId: string; winnerName: string } | null>("undoLastSpin");
  const clearSpinHistory = useMutation<[wheelId: string], void>("clearSpinHistory");

  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [confettiRun, setConfettiRun] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [redoStack, setRedoStack] = useState<{ entryId: string; winnerName: string }[]>([]);

  const wheelEntries = useMemo<WheelEntry[]>(
    () => entries.map((e) => ({ id: e.id, name: e.name, hitCount: e.hitCount })),
    [entries]
  );

  if (wheel === undefined || role === undefined) {
    return <main className="p-8">Loading…</main>;
  }
  if (wheel === null) {
    return (
      <main className="p-8">
        <p>Wheel not found.</p>
        <Link to="/" className="text-blue-600 underline">Go home</Link>
      </main>
    );
  }

  const isOwner = role === "owner";
  const canEdit = role === "owner" || (role === "editor" && wheel.accessLevel === "editable");
  const canSpin = role !== "none";
  const winnerEntry = winner ? entries.find((e) => e.id === winner.id) : null;
  const winnerHitCount = winnerEntry?.hitCount ?? 0;

  return (
    <main className="flex-1 px-6 py-6 grid lg:grid-cols-[1fr_360px] gap-6 max-w-6xl w-full mx-auto">
      <section className="flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim()) void updateWheel(wheel.id, { name: nameDraft.trim() });
                setEditingName(false);
              }}
            >
              <input
                autoFocus
                value={nameDraft}
                onInput={(e) => setNameDraft((e.currentTarget as HTMLInputElement).value)}
                onBlur={() => setEditingName(false)}
                className="text-2xl font-semibold border-b border-neutral-300 focus:border-[#0076b8] outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => { if (isOwner) { setNameDraft(wheel.name); setEditingName(true); } }}
              className="text-2xl font-semibold text-left"
              disabled={!isOwner}
            >
              {wheel.name}
            </button>
          )}

          <div className="flex items-center gap-2">
            <ShareButton slug={wheel.slug} />
            {isOwner ? (
              <AccessLevelToggle
                value={wheel.accessLevel}
                onChange={(next) => void updateWheel(wheel.id, { accessLevel: next })}
              />
            ) : null}
          </div>
        </div>

        <SpinWheel
          entries={wheelEntries}
          spinning={spinning}
          canSpin={canSpin}
          onSpinStart={() => { setSpinning(true); setWinner(null); }}
          onSpinEnd={async (w) => {
            setSpinning(false);
            setWinner(w);
            setConfettiRun(true);
            setRedoStack([]);
            await recordSpin(wheel.id, w.id);
          }}
        />

        <Confetti run={confettiRun} onDone={() => setConfettiRun(false)} />

        <p className="text-center text-sm text-neutral-500">
          {entries.length === 0
            ? "Add names to spin"
            : canSpin
              ? "Click the wheel to spin"
              : "Sign in or get access to spin"}
        </p>
      </section>

      <aside className="flex flex-col gap-4">
        <NameList
          entries={entries}
          canEdit={canEdit}
          isOwner={isOwner}
          onAdd={(names) => void addEntries(wheel.id, names)}
          onRemove={(id) => void removeEntry(id)}
          onShuffle={() => void shuffleEntries(wheel.id)}
          onResetHits={() => void resetHitCounts(wheel.id)}
          onClear={() => void clearEntries(wheel.id)}
        />

        <SpinHistoryList
          spins={spins}
          isOwner={isOwner}
          canUndo={spins.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={async () => {
            const popped = await undoLastSpin(wheel.id);
            if (popped) setRedoStack((s) => [...s, popped]);
          }}
          onRedo={async () => {
            const last = redoStack[redoStack.length - 1];
            if (!last || !last.entryId) return;
            await recordSpin(wheel.id, last.entryId);
            setRedoStack((s) => s.slice(0, -1));
          }}
          onClear={() => void clearSpinHistory(wheel.id)}
        />

        {isOwner ? (
          <button
            type="button"
            onClick={async () => {
              if (!confirm(`Delete "${wheel.name}"? This cannot be undone.`)) return;
              const del = useMutation; // prevent accidental import-elision
              void del;
            }}
            className="text-sm text-red-600 self-start"
          >
            Delete wheel
          </button>
        ) : null}
      </aside>

      <WinnerModal
        winner={winner}
        hitCount={winnerHitCount}
        canRemove={canEdit && !!winnerEntry}
        onSpinAgain={() => setWinner(null)}
        onRemoveAndSpin={async () => {
          if (!winnerEntry) return;
          await removeEntry(winnerEntry.id);
          setWinner(null);
        }}
        onClose={() => setWinner(null)}
      />
    </main>
  );
}
```

- [ ] **Step 2: Fix the dummy delete-wheel reference**

The "Delete wheel" button has a placeholder. Replace its `onClick` with a real `deleteWheel` mutation. Add at top of component (next to other useMutations):

```ts
const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
const navigate = useNavigate();
```

Add `useNavigate` to the import list:

```ts
import { Link, useMutation, useNavigate, useParams, useQuery } from "lakebed/client";
```

Replace the Delete button block with:

```tsx
{isOwner ? (
  <button
    type="button"
    onClick={async () => {
      if (!confirm(`Delete "${wheel.name}"? This cannot be undone.`)) return;
      await deleteWheel(wheel.id);
      navigate("/");
    }}
    className="text-sm text-red-600 self-start"
  >
    Delete wheel
  </button>
) : null}
```

- [ ] **Step 3: Typecheck and manual smoke**

```bash
npx tsc --noEmit
npx lakebed dev --port 3000
```

In a browser: create wheel, add names, spin, see winner + confetti, undo, redo, share link, toggle access, delete wheel.

- [ ] **Step 4: Commit**

```bash
git add client/pages/WheelPage.tsx
git commit -m "feat: WheelPage wires SpinWheel, history, sidebar"
```

---

## Task 14: Local manual verification

**Files:** none — manual test pass.

- [ ] **Step 1: Boot dev server**

```bash
npx lakebed dev --port 3000
```

- [ ] **Step 2: Run the verification checklist**

In a browser at http://localhost:3000:

1. Dashboard renders with auth bar showing guest identity.
2. Create wheel "Friday lunch" → redirected to `/wheel/<slug>`.
3. Add names "Alex, Sam, Dafydd" via comma input → 3 entries appear.
4. Click wheel → it spins for ~6s → winner modal appears with confetti firing.
5. Spin again → second winner; participant counts reflect hits.
6. Undo last spin → most-recent history row gone, hit count decremented; redo brings it back.
7. Toggle access to Editable → reload, names list editable controls still visible.
8. Open the share URL in a private/incognito window → wheel renders read-only or editable per current setting; cannot delete/toggle.
9. Sign in with Google in the original window → expect to see an empty dashboard (different identity). Sign out → guest wheel reappears.
10. Delete wheel from dashboard → no longer in list.

- [ ] **Step 3: Inspect DB**

```bash
npx lakebed db dump --port 3000
```

Expected: rows for `wheels`, `entries`, `spinHistory` with strings only; `hitCount`/`order` zero-padded; timestamps ISO strings.

- [ ] **Step 4: Commit if any tweaks were needed**

```bash
git add -A
git commit -m "fix: post-verification tweaks" || echo "no tweaks needed"
```

---

## Task 15: Anonymous deploy + verification

**Files:** none — deploy commands only.

- [ ] **Step 1: Anonymous deploy**

```bash
npx lakebed deploy
```

Expected: prints a hosted URL like `https://<id>.lakebed.app/d/<slug>`.

- [ ] **Step 2: Smoke test the hosted URL**

Open the URL in a browser. Repeat key items from Task 14: create wheel, add names, spin once, confirm confetti + winner.

- [ ] **Step 3: Note the URL**

Capture the deploy URL into a scratch note (commit message or PR description) for the next task.

---

## Task 16: Claim deploy + reserve subdomain + redeploy

**Files:** none.

- [ ] **Step 1: Claim**

```bash
npx lakebed claim
```

Expected: opens a browser flow; on success, writes `.lakebed/deploy.json` (gitignored).

- [ ] **Step 2: Reserve subdomain**

```bash
npx lakebed domains add spin-the-wheel.lakebed.app
```

If taken, try `haven-spin-the-wheel.lakebed.app`.

- [ ] **Step 3: Redeploy claimed**

```bash
npx lakebed deploy
```

- [ ] **Step 4: Smoke test on the lakebed.app subdomain**

Run the same checklist from Task 14, plus:

- Sign in with Google (real Google account) — auth bar updates with name + picture.
- Create a wheel while signed in — appears in `getMyWheels` while signed in; sign out, guest dashboard is separate. (Expected: no merge across identities — matches the design "fresh start" trade-off.)

- [ ] **Step 5: Inspect hosted DB to confirm data persisted**

```bash
npx lakebed db dump
```

(Run from capsule dir; uses saved claim token.)

---

## Task 17: Tear down Vercel + Convex

**Files:** none — destructive external operations.

**STOP.** Only run this task after Task 16 is verified live and you have manually confirmed the lakebed deploy works end-to-end.

- [ ] **Step 1: Confirm lakebed is live**

Open the lakebed.app URL in a fresh browser, complete a full spin cycle. If anything fails, abort this task and fix.

- [ ] **Step 2: List Vercel projects to confirm name**

```bash
npx vercel projects ls
```

Expected: shows `spin-the-wheel-app` (or similar). Note its exact name.

- [ ] **Step 3: Remove Vercel project**

```bash
npx vercel project rm spin-the-wheel-app
```

This deletes the project, deployments, env vars, and prod URL on Vercel. **Irreversible.**

- [ ] **Step 4: Decommission Convex deployment**

```bash
npx convex deployments list
npx convex env list
# To delete the deployment, use the Convex dashboard at https://dashboard.convex.dev
```

Convex deployments are deleted via the dashboard. Open the project, Settings → Danger Zone → Delete Deployment. **Irreversible.**

- [ ] **Step 5: Remove archived next.js source from working tree**

```bash
git rm -r archive/nextjs
git commit -m "chore: remove archived next.js source after lakebed cutover"
```

(History preserves it; recovery via `git log --all -- archive/nextjs`.)

- [ ] **Step 6: Open PR and merge**

```bash
git push -u origin feat/lakebed-rewrite
gh pr create \
  --title "Rewrite app on Lakebed" \
  --body "Replaces Next.js + Convex + Clerk + Vercel with a single Lakebed capsule. See docs/superpowers/specs/2026-05-29-lakebed-rewrite-design.md."
```

Wait for CI / review. Merge.

- [ ] **Step 7: Post-merge sanity**

```bash
git checkout main
git pull
npx lakebed deploy
```

Final hosted smoke test on the main-branch deploy.

---

## Self-Review Notes

- **Spec coverage:** every section of the design doc maps to a task — schema (T3), wheel CRUD (T4), entries (T5), spin history (T6), routing+auth (T7), dashboard (T8), wheel rendering (T9), confetti (T10), modal/share/access (T11), name list + history list (T12), wheelpage glue (T13), local verify (T14), deploy + claim (T15-16), teardown (T17).
- **Type consistency:** `Wheel`/`Entry`/`Spin`/`AccessLevel`/`AccessRole` defined in shared/types.ts; queries return matching types via `rowToWheel`/`rowToEntry`/`rowToSpin`.
- **Mutation names:** `createWheel`, `updateWheel`, `deleteWheel`, `addEntries`, `removeEntry`, `shuffleEntries`, `resetHitCounts`, `clearEntries`, `recordSpin`, `undoLastSpin`, `clearSpinHistory` — matched in client `useMutation` calls.
- **Open items called out in spec:** custom font fallback, guest→Google identity merge — both accepted as v0 trade-offs and documented; no plan task tries to solve them.
- **Destructive actions gated:** Task 17 is the only destructive task and explicitly requires Task 16 verification before it runs.

---

# PLAN REVISION (2026-05-29, mid-execution)

After completing Tasks 1–3, Task 4 hit a hard incompatibility with lakebed v0's actual type defs (`node_modules/lakebed/src/server.d.ts`):

```ts
export function query<T>(handler: (ctx: ServerContext) => T): ...
export function useQuery<T>(name: string): T;  // client side, no args
```

**Queries take no args and `useQuery` accepts no args.** They are no-arg reactive subscriptions. Mutations CAN take args.

The original Tasks 4–17 are **superseded** by Tasks 4R–17R below. The architecture changes:

- All queries are no-arg. They return every row the current `ctx.auth.userId` is authorized to see.
- Client-side filtering by URL slug is fine — N is small.
- New table `wheelAccess` (userId, wheelId, slug) records "this user has visited this wheel". When a visitor lands on `/wheel/:slug`, the client calls `enterWheel(slug)` mutation once which inserts a `wheelAccess` row if missing. After that, the user's reactive queries include that wheel + its entries + its history.
- The owner doesn't need a `wheelAccess` row — `getMyWheels` returns all wheels where `ownerId === userId`.
- The `getAccessibleWheels` query returns the union: wheels owned + wheels the user has wheelAccess rows for.
- `getAccessibleEntries` / `getAccessibleSpins` return entries/spins for any wheelId in the user's accessible-wheel set.

This is the smallest change that preserves reactivity.


## Task 4R: Add `wheelAccess` table to schema

**Files:** Modify `server/index.ts` schema block.

- [ ] Step 1: Edit the `schema:` object in `server/index.ts` to add `wheelAccess`:

```ts
schema: {
  wheels: table({
    slug: string(),
    name: string(),
    ownerId: string(),
    accessLevel: string(),
  }),
  entries: table({
    wheelId: string(),
    name: string(),
    hitCount: string(),
    order: string(),
  }),
  spinHistory: table({
    wheelId: string(),
    winnerName: string(),
    entryId: string(),
    timestamp: string(),
  }),
  wheelAccess: table({
    userId: string(),
    wheelId: string(),
    slug: string(),
  }),
},
```

- [ ] Step 2: `npx tsc --noEmit` (exit 0) and dev boot smoke (200).
- [ ] Step 3: Commit: `git commit -am "feat: add wheelAccess table"`


## Task 5R: Server queries (all no-arg)

**Files:** Modify the `queries:` block in `server/index.ts`.

Helper to build the set of wheelIds visible to the current user:

```ts
function accessibleWheelIds(ctx: Ctx): Set<string> {
  const ids = new Set<string>();
  for (const w of ctx.db.wheels.where("ownerId", ctx.auth.userId).all()) {
    ids.add(w.id);
  }
  for (const a of ctx.db.wheelAccess.where("userId", ctx.auth.userId).all()) {
    ids.add(a.wheelId);
  }
  return ids;
}
```

Place it next to `roleFor` (above the `capsule({...})` call).

Then replace the `queries:` block with:

```ts
queries: {
  getAccessibleWheels: query((ctx) => {
    const ids = accessibleWheelIds(ctx);
    const wheels: Wheel[] = [];
    for (const id of ids) {
      const row = ctx.db.wheels.get(id);
      if (row) wheels.push(rowToWheel(row));
    }
    wheels.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
    return wheels;
  }),

  getMyWheelOwnership: query((ctx) => {
    const out: Record<string, true> = {};
    for (const w of ctx.db.wheels.where("ownerId", ctx.auth.userId).all()) {
      out[w.id] = true;
    }
    return out;
  }),

  getAccessibleEntries: query((ctx) => {
    const ids = accessibleWheelIds(ctx);
    const out: Entry[] = [];
    for (const id of ids) {
      for (const e of ctx.db.entries.where("wheelId", id).all()) {
        out.push(rowToEntry(e));
      }
    }
    out.sort((a, b) =>
      a.wheelId === b.wheelId ? a.order - b.order : a.wheelId < b.wheelId ? -1 : 1
    );
    return out;
  }),

  getAccessibleSpins: query((ctx) => {
    const ids = accessibleWheelIds(ctx);
    const out: Spin[] = [];
    for (const id of ids) {
      for (const s of ctx.db.spinHistory.where("wheelId", id).all()) {
        out.push(rowToSpin(s));
      }
    }
    out.sort((a, b) => (a.timestamp > b.timestamp ? -1 : 1));
    return out;
  }),
},
```

Verify: `npx tsc --noEmit` exit 0; dev boot 200.

Commit: `git commit -am "feat: server queries — accessible wheels/entries/spins"`


## Task 6R: Server mutations — wheel CRUD + enterWheel

**Files:** Modify the `mutations:` block in `server/index.ts`.

```ts
mutations: {
  createWheel: mutation((ctx: Ctx, name: string): string => {
    const trimmed = name.trim().slice(0, 80);
    const safeName = trimmed || "Untitled wheel";
    let slug = generateSlug();
    for (let i = 0; i < 5; i++) {
      const exists = ctx.db.wheels.where("slug", slug).all().length > 0;
      if (!exists) break;
      slug = generateSlug();
    }
    ctx.db.wheels.insert({
      slug,
      name: safeName,
      ownerId: ctx.auth.userId,
      accessLevel: "view_and_spin",
    });
    return slug;
  }),

  enterWheel: mutation((ctx: Ctx, slug: string): string | null => {
    const matches = ctx.db.wheels.where("slug", slug).all();
    const wheel = matches[0];
    if (!wheel) return null;
    if (wheel.ownerId === ctx.auth.userId) return wheel.id;
    const existing = ctx.db.wheelAccess
      .where("userId", ctx.auth.userId)
      .all()
      .find((a) => a.wheelId === wheel.id);
    if (!existing) {
      ctx.db.wheelAccess.insert({
        userId: ctx.auth.userId,
        wheelId: wheel.id,
        slug: wheel.slug,
      });
    }
    return wheel.id;
  }),

  updateWheel: mutation(
    (ctx: Ctx, wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }) => {
      const w = ctx.db.wheels.get(wheelId);
      if (!w || w.ownerId !== ctx.auth.userId) return;
      const next: { name?: string; accessLevel?: string } = {};
      if (typeof patch.name === "string") {
        const t = patch.name.trim().slice(0, 80);
        if (t) next.name = t;
      }
      if (patch.accessLevel === "view_and_spin" || patch.accessLevel === "editable") {
        next.accessLevel = patch.accessLevel;
      }
      if (Object.keys(next).length === 0) return;
      ctx.db.wheels.update(wheelId, next);
    }
  ),

  deleteWheel: mutation((ctx: Ctx, wheelId: string) => {
    const w = ctx.db.wheels.get(wheelId);
    if (!w || w.ownerId !== ctx.auth.userId) return;
    for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
      ctx.db.entries.delete(e.id);
    }
    for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
      ctx.db.spinHistory.delete(h.id);
    }
    for (const a of ctx.db.wheelAccess.where("wheelId", wheelId).all()) {
      ctx.db.wheelAccess.delete(a.id);
    }
    ctx.db.wheels.delete(wheelId);
  }),
},
```

Verify: `npx tsc --noEmit` exit 0; dev boot 200.

Commit: `git commit -am "feat: wheel CRUD + enterWheel mutations"`


## Task 7R: Entry mutations + access helpers

**Files:** Modify `server/index.ts`. Add helpers and append entries to `mutations:`.

Add above `capsule({...})`, alongside `roleFor`:

```ts
function canEditWheel(ctx: Ctx, wheelId: string): boolean {
  const w = ctx.db.wheels.get(wheelId);
  if (!w) return false;
  if (w.ownerId === ctx.auth.userId) return true;
  return w.accessLevel === "editable";
}

function isWheelOwner(ctx: Ctx, wheelId: string): boolean {
  const w = ctx.db.wheels.get(wheelId);
  return !!w && w.ownerId === ctx.auth.userId;
}
```

Append to `mutations:`:

```ts
addEntries: mutation((ctx: Ctx, wheelId: string, names: string[]) => {
  if (!canEditWheel(ctx, wheelId)) return;
  const existing = ctx.db.entries.where("wheelId", wheelId).all();
  let nextOrder = existing.length;
  for (const raw of names) {
    const n = raw.trim().slice(0, 60);
    if (!n) continue;
    ctx.db.entries.insert({
      wheelId,
      name: n,
      hitCount: padNum(0),
      order: padNum(nextOrder++),
    });
  }
}),

removeEntry: mutation((ctx: Ctx, entryId: string) => {
  const e = ctx.db.entries.get(entryId);
  if (!e) return;
  if (!canEditWheel(ctx, e.wheelId as string)) return;
  ctx.db.entries.delete(entryId);
}),

shuffleEntries: mutation((ctx: Ctx, wheelId: string) => {
  if (!canEditWheel(ctx, wheelId)) return;
  const rows = ctx.db.entries.where("wheelId", wheelId).all();
  const shuffled = [...rows];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  shuffled.forEach((row, idx) => {
    ctx.db.entries.update(row.id, { order: padNum(idx) });
  });
}),

resetHitCounts: mutation((ctx: Ctx, wheelId: string) => {
  if (!isWheelOwner(ctx, wheelId)) return;
  for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
    ctx.db.entries.update(e.id, { hitCount: padNum(0) });
  }
}),

clearEntries: mutation((ctx: Ctx, wheelId: string) => {
  if (!isWheelOwner(ctx, wheelId)) return;
  for (const e of ctx.db.entries.where("wheelId", wheelId).all()) {
    ctx.db.entries.delete(e.id);
  }
}),
```

Verify and commit: `git commit -am "feat: entry mutations + access helpers"`


## Task 8R: Spin history mutations

**Files:** Modify `server/index.ts`. Append to `mutations:`.

```ts
recordSpin: mutation((ctx: Ctx, wheelId: string, entryId: string) => {
  const w = ctx.db.wheels.get(wheelId);
  if (!w) return;
  const role = roleFor(ctx, w as { ownerId: string; accessLevel: string });
  if (role === "none") return;
  const entry = ctx.db.entries.get(entryId);
  if (!entry || entry.wheelId !== wheelId) return;
  const winnerName = entry.name as string;
  const newCount = unpadNum(entry.hitCount as string) + 1;
  ctx.db.entries.update(entryId, { hitCount: padNum(newCount) });
  ctx.db.spinHistory.insert({
    wheelId,
    winnerName,
    entryId,
    timestamp: new Date().toISOString(),
  });
}),

undoLastSpin: mutation(
  (ctx: Ctx, wheelId: string): { entryId: string; winnerName: string } | null => {
    if (!isWheelOwner(ctx, wheelId)) return null;
    const last = ctx.db.spinHistory
      .where("wheelId", wheelId)
      .orderBy("timestamp", "desc")
      .limit(1)
      .all();
    if (last.length === 0) return null;
    const row = last[0];
    ctx.db.spinHistory.delete(row.id);
    if (row.entryId) {
      const e = ctx.db.entries.get(row.entryId as string);
      if (e) {
        const newCount = Math.max(0, unpadNum(e.hitCount as string) - 1);
        ctx.db.entries.update(e.id, { hitCount: padNum(newCount) });
      }
    }
    return { entryId: row.entryId as string, winnerName: row.winnerName as string };
  }
),

clearSpinHistory: mutation((ctx: Ctx, wheelId: string) => {
  if (!isWheelOwner(ctx, wheelId)) return;
  for (const h of ctx.db.spinHistory.where("wheelId", wheelId).all()) {
    ctx.db.spinHistory.delete(h.id);
  }
}),
```

Verify; commit: `git commit -am "feat: spin history mutations"`


## Task 9R: Client router + auth bar + page stubs

Same as the original Task 7 from the superseded plan, with these adjustments:

- `useQuery<T>(name)` is **no-arg** — client hook signature is `useQuery<T>(name: string): T`. Pass the query name only.
- The `client/pages/Dashboard.tsx` and `client/pages/WheelPage.tsx` skeletons stay the same as the original Task 7 (just stubs).

(Use the EXACT code from original Task 7, Steps 1–7, in the superseded plan above. Only the data-fetching change — no-arg `useQuery` — affects later tasks.)

Commit: `git commit -am "feat: client router skeleton with auth bar + page stubs"`

## Task 10R: Dashboard page (no-arg query model)

**Files:** Replace `client/pages/Dashboard.tsx`.

```tsx
import { useState } from "preact/hooks";
import { Link, useMutation, useNavigate, useQuery } from "lakebed/client";
import type { Wheel } from "../../shared/types";

export function Dashboard() {
  const wheels = useQuery<Wheel[]>("getAccessibleWheels") ?? [];
  const ownership = useQuery<Record<string, true>>("getMyWheelOwnership") ?? {};
  const createWheel = useMutation<[name: string], string>("createWheel");
  const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  async function onCreate(e: Event) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const slug = await createWheel(name.trim() || "New wheel");
      setName("");
      if (slug) navigate(`/wheel/${slug}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-6 py-10 w-full">
      <h1 className="text-2xl font-semibold mb-6">Your wheels</h1>

      <form onSubmit={onCreate} className="flex gap-2 mb-8">
        <input
          value={name}
          onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)}
          placeholder="Wheel name"
          className="flex-1 border border-neutral-300 rounded px-3 py-2"
        />
        <button
          type="submit"
          disabled={creating}
          className="bg-[#0076b8] text-white rounded px-4 py-2 font-medium disabled:opacity-50"
        >
          New wheel
        </button>
      </form>

      {wheels.length === 0 ? (
        <p className="text-neutral-500">No wheels yet. Create one above.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 border border-neutral-200 rounded">
          {wheels.map((w) => (
            <li key={w.id} className="flex items-center justify-between px-4 py-3">
              <Link to={`/wheel/${w.slug}`} className="font-medium hover:underline">{w.name}</Link>
              {ownership[w.id] ? (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Delete "${w.name}"?`)) void deleteWheel(w.id);
                  }}
                  className="text-sm text-red-600 hover:underline"
                >
                  Delete
                </button>
              ) : (
                <span className="text-xs text-neutral-400">shared</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
```

Commit: `git commit -am "feat: dashboard — list/create/delete with no-arg queries"`


## Task 11R: SpinWheel component

Use the EXACT `client/components/SpinWheel.tsx` from the original Task 9 — no changes needed; it doesn't touch lakebed queries.

Commit: `git commit -am "feat: SpinWheel 2D canvas component"`

## Task 12R: Confetti component

Use the EXACT `client/components/Confetti.tsx` from the original Task 10 — no changes.

Commit: `git commit -am "feat: 2D canvas confetti overlay"`

## Task 13R: Modal + Share + AccessLevelToggle

Use the EXACT files from the original Task 11 (`WinnerModal.tsx`, `ShareButton.tsx`, `AccessLevelToggle.tsx`) — no changes.

Commit: `git commit -am "feat: WinnerModal, ShareButton, AccessLevelToggle"`

## Task 14R: NameList + SpinHistoryList

Use the EXACT files from the original Task 12 — no changes.

Commit: `git commit -am "feat: NameList and SpinHistoryList components"`


## Task 15R: WheelPage — no-arg queries with client filtering

**Files:** Replace `client/pages/WheelPage.tsx`.

```tsx
import { useEffect, useMemo, useState } from "preact/hooks";
import { Link, useMutation, useNavigate, useParams, useQuery } from "lakebed/client";
import type { AccessLevel, Entry, Spin, Wheel } from "../../shared/types";
import type { WheelEntry } from "../../shared/weighting";
import { SpinWheel } from "../components/SpinWheel";
import { Confetti } from "../components/Confetti";
import { WinnerModal } from "../components/WinnerModal";
import { NameList } from "../components/NameList";
import { SpinHistoryList } from "../components/SpinHistoryList";
import { ShareButton } from "../components/ShareButton";
import { AccessLevelToggle } from "../components/AccessLevelToggle";

export function WheelPage() {
  const { slug } = useParams<{ slug: string }>();
  const wheels = useQuery<Wheel[]>("getAccessibleWheels") ?? [];
  const ownership = useQuery<Record<string, true>>("getMyWheelOwnership") ?? {};
  const allEntries = useQuery<Entry[]>("getAccessibleEntries") ?? [];
  const allSpins = useQuery<Spin[]>("getAccessibleSpins") ?? [];

  const enterWheel = useMutation<[slug: string], string | null>("enterWheel");
  const updateWheel = useMutation<
    [wheelId: string, patch: { name?: string; accessLevel?: AccessLevel }],
    void
  >("updateWheel");
  const deleteWheel = useMutation<[wheelId: string], void>("deleteWheel");
  const addEntries = useMutation<[wheelId: string, names: string[]], void>("addEntries");
  const removeEntry = useMutation<[entryId: string], void>("removeEntry");
  const shuffleEntries = useMutation<[wheelId: string], void>("shuffleEntries");
  const resetHitCounts = useMutation<[wheelId: string], void>("resetHitCounts");
  const clearEntries = useMutation<[wheelId: string], void>("clearEntries");
  const recordSpin = useMutation<[wheelId: string, entryId: string], void>("recordSpin");
  const undoLastSpin = useMutation<
    [wheelId: string],
    { entryId: string; winnerName: string } | null
  >("undoLastSpin");
  const clearSpinHistory = useMutation<[wheelId: string], void>("clearSpinHistory");

  const navigate = useNavigate();
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [confettiRun, setConfettiRun] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [redoStack, setRedoStack] = useState<{ entryId: string; winnerName: string }[]>([]);
  const [enterAttempted, setEnterAttempted] = useState(false);
  const [enterFailed, setEnterFailed] = useState(false);

  const wheel = useMemo(() => wheels.find((w) => w.slug === slug) ?? null, [wheels, slug]);
  const isOwner = !!wheel && !!ownership[wheel.id];
  const canEdit = isOwner || (!!wheel && wheel.accessLevel === "editable");
  const canSpin = !!wheel;

  useEffect(() => {
    if (wheel || enterAttempted) return;
    setEnterAttempted(true);
    void enterWheel(slug).then((id) => {
      if (!id) setEnterFailed(true);
    });
  }, [slug, wheel, enterAttempted, enterWheel]);

  const entries = useMemo(
    () => (wheel ? allEntries.filter((e) => e.wheelId === wheel.id) : []),
    [allEntries, wheel]
  );
  const spins = useMemo(
    () =>
      wheel
        ? allSpins.filter((s) => s.wheelId === wheel.id).slice(0, 50)
        : [],
    [allSpins, wheel]
  );
  const wheelEntries = useMemo<WheelEntry[]>(
    () => entries.map((e) => ({ id: e.id, name: e.name, hitCount: e.hitCount })),
    [entries]
  );

  if (!wheel) {
    if (enterFailed) {
      return (
        <main className="p-8">
          <p>Wheel not found.</p>
          <Link to="/" className="text-blue-600 underline">Go home</Link>
        </main>
      );
    }
    return <main className="p-8">Loading…</main>;
  }

  const winnerEntry = winner ? entries.find((e) => e.id === winner.id) : null;
  const winnerHitCount = winnerEntry?.hitCount ?? 0;

  return (
    <main className="flex-1 px-6 py-6 grid lg:grid-cols-[1fr_360px] gap-6 max-w-6xl w-full mx-auto">
      <section className="flex flex-col gap-4 min-w-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim()) void updateWheel(wheel.id, { name: nameDraft.trim() });
                setEditingName(false);
              }}
            >
              <input
                autoFocus
                value={nameDraft}
                onInput={(e) => setNameDraft((e.currentTarget as HTMLInputElement).value)}
                onBlur={() => setEditingName(false)}
                className="text-2xl font-semibold border-b border-neutral-300 focus:border-[#0076b8] outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isOwner) {
                  setNameDraft(wheel.name);
                  setEditingName(true);
                }
              }}
              className="text-2xl font-semibold text-left"
              disabled={!isOwner}
            >
              {wheel.name}
            </button>
          )}

          <div className="flex items-center gap-2">
            <ShareButton slug={wheel.slug} />
            {isOwner ? (
              <AccessLevelToggle
                value={wheel.accessLevel}
                onChange={(next) => void updateWheel(wheel.id, { accessLevel: next })}
              />
            ) : null}
          </div>
        </div>

        <SpinWheel
          entries={wheelEntries}
          spinning={spinning}
          canSpin={canSpin}
          onSpinStart={() => {
            setSpinning(true);
            setWinner(null);
          }}
          onSpinEnd={async (w) => {
            setSpinning(false);
            setWinner(w);
            setConfettiRun(true);
            setRedoStack([]);
            await recordSpin(wheel.id, w.id);
          }}
        />

        <Confetti run={confettiRun} onDone={() => setConfettiRun(false)} />

        <p className="text-center text-sm text-neutral-500">
          {entries.length === 0
            ? "Add names to spin"
            : canSpin
              ? "Click the wheel to spin"
              : "You don't have access to spin"}
        </p>
      </section>

      <aside className="flex flex-col gap-4">
        <NameList
          entries={entries}
          canEdit={canEdit}
          isOwner={isOwner}
          onAdd={(names) => void addEntries(wheel.id, names)}
          onRemove={(id) => void removeEntry(id)}
          onShuffle={() => void shuffleEntries(wheel.id)}
          onResetHits={() => void resetHitCounts(wheel.id)}
          onClear={() => void clearEntries(wheel.id)}
        />

        <SpinHistoryList
          spins={spins}
          isOwner={isOwner}
          canUndo={spins.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={async () => {
            const popped = await undoLastSpin(wheel.id);
            if (popped) setRedoStack((s) => [...s, popped]);
          }}
          onRedo={async () => {
            const last = redoStack[redoStack.length - 1];
            if (!last || !last.entryId) return;
            await recordSpin(wheel.id, last.entryId);
            setRedoStack((s) => s.slice(0, -1));
          }}
          onClear={() => void clearSpinHistory(wheel.id)}
        />

        {isOwner ? (
          <button
            type="button"
            onClick={async () => {
              if (!confirm(`Delete "${wheel.name}"? This cannot be undone.`)) return;
              await deleteWheel(wheel.id);
              navigate("/");
            }}
            className="text-sm text-red-600 self-start"
          >
            Delete wheel
          </button>
        ) : null}
      </aside>

      <WinnerModal
        winner={winner}
        hitCount={winnerHitCount}
        canRemove={canEdit && !!winnerEntry}
        onSpinAgain={() => setWinner(null)}
        onRemoveAndSpin={async () => {
          if (!winnerEntry) return;
          await removeEntry(winnerEntry.id);
          setWinner(null);
        }}
        onClose={() => setWinner(null)}
      />
    </main>
  );
}
```

Verify with tsc + dev boot. Commit: `git commit -am "feat: WheelPage with no-arg queries + client-side slug filter"`


## Task 16R: Local manual verification

Same checklist as the original Task 14 — boot dev, click through dashboard + wheel page, confirm spin/undo/share/access toggle/delete behavior. Inspect with `npx lakebed db dump --port 3000`.

## Task 17R: Anonymous deploy

Same as original Task 15.

## Task 18R: Claim + subdomain + redeploy

Same as original Task 16.

## Task 19R: Tear down Vercel + Convex

Same as original Task 17. **Gated on Task 18R verification.**

