# Convex Wheel Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move wheel persistence from localStorage to Convex with shareable URLs, anonymous creation, and sign-in-to-claim ownership.

**Architecture:** Every wheel is a Convex document from creation. Entries and spin history are separate tables (no unbounded arrays). Anonymous users get a localStorage sessionId; signing in claims their wheels permanently. Optimistic updates keep the UI snappy. Shared wheels at `/wheel/:slug` with configurable access levels.

**Tech Stack:** Convex (backend + real-time subscriptions), Clerk (auth via ConvexProviderWithClerk), Next.js 16 App Router, React 19

**Spec:** `docs/superpowers/specs/2026-04-22-convex-wheel-storage-design.md`

**Key references:**
- Convex guidelines: `convex/_generated/ai/guidelines.md`
- Next.js 16: middleware is now `proxy.ts` (already in place at `src/proxy.ts`)
- Current app: single-page at `/`, all state in localStorage via `src/lib/storage.ts`
- Auth: Clerk already integrated (`@clerk/nextjs`), `ClerkProvider` in `src/app/layout.tsx`

---

## File Structure

### New files

| File | Responsibility |
|------|---------------|
| `convex/schema.ts` | Convex schema: wheels, entries, spinHistory tables + indexes |
| `convex/wheels.ts` | Wheel CRUD mutations + queries |
| `convex/entries.ts` | Entry mutations + queries |
| `convex/spinHistory.ts` | Spin recording + history queries |
| `convex/lib/access.ts` | `checkWheelAccess` shared auth helper |
| `convex/lib/slug.ts` | Slug generation utility |
| `src/hooks/useSessionId.ts` | localStorage sessionId hook |
| `src/hooks/useClaimWheels.ts` | Auto-claim wheels on sign-in |
| `src/app/wheel/[slug]/page.tsx` | Wheel page — spin, edit, history |
| `src/components/WheelDashboard.tsx` | Home page wheel list + create |
| `src/components/AccessLevelToggle.tsx` | Owner toggle for wheel access level |
| `src/components/ShareButton.tsx` | Copy wheel URL to clipboard |

### Modified files

| File | Changes |
|------|---------|
| `src/app/layout.tsx` | Replace `ClerkProvider` with `ConvexProviderWithClerk` wrapping |
| `src/app/page.tsx` | Replace current wheel UI with `WheelDashboard` |
| `src/components/SpinWheel.tsx` | Accept `canSpin` prop to control spin button visibility |
| `src/components/NameList.tsx` | Accept `canEdit` prop, use Convex mutation callbacks |
| `src/components/SpinHistory.tsx` | Accept Convex-sourced history array |
| `src/components/WinnerModal.tsx` | Accept `canRemove` prop for access control |

### Deleted files

| File | Reason |
|------|--------|
| `src/lib/storage.ts` | Replaced by Convex — delete after migration task |
| `src/components/WheelSelector.tsx` | Replaced by dashboard + URL-based wheel selection |

---

## Task 1: Convex Schema

**Files:**
- Create: `convex/schema.ts`

- [ ] **Step 1: Create schema with all three tables and indexes**

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  wheels: defineTable({
    name: v.string(),
    slug: v.string(),
    ownerId: v.optional(v.string()),
    sessionId: v.string(),
    accessLevel: v.union(v.literal("view_and_spin"), v.literal("editable")),
  })
    .index("by_slug", ["slug"])
    .index("by_sessionId", ["sessionId"])
    .index("by_ownerId", ["ownerId"]),

  entries: defineTable({
    wheelId: v.id("wheels"),
    name: v.string(),
    hitCount: v.number(),
    order: v.number(),
  }).index("by_wheelId", ["wheelId"]),

  spinHistory: defineTable({
    wheelId: v.id("wheels"),
    winnerName: v.string(),
    timestamp: v.number(),
  }).index("by_wheelId", ["wheelId"]),
});
```

- [ ] **Step 2: Run Convex dev to generate types**

Run: `npx convex dev --once`
Expected: Schema pushed, `convex/_generated/dataModel.d.ts` updated with typed tables.

- [ ] **Step 3: Commit**

```bash
git add convex/schema.ts
git commit -m "feat: add Convex schema for wheels, entries, spinHistory"
```

---

## Task 2: Slug Generation Utility

**Files:**
- Create: `convex/lib/slug.ts`

- [ ] **Step 1: Create slug generator**

```typescript
// convex/lib/slug.ts
const CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateSlug(): string {
  let slug = "";
  for (let i = 0; i < 8; i++) {
    slug += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return slug;
}
```

No ambiguous chars (0/O/1/l/I removed from charset).

- [ ] **Step 2: Commit**

```bash
git add convex/lib/slug.ts
git commit -m "feat: add slug generation utility"
```

---

## Task 3: Access Control Helper

**Files:**
- Create: `convex/lib/access.ts`

- [ ] **Step 1: Create checkWheelAccess function**

```typescript
// convex/lib/access.ts
import { Doc } from "../_generated/dataModel";
import { QueryCtx } from "../_generated/server";

export type AccessLevel = "owner" | "editor" | "viewer" | "none";

export async function checkWheelAccess(
  ctx: QueryCtx,
  wheel: Doc<"wheels">,
  sessionId: string
): Promise<AccessLevel> {
  const identity = await ctx.auth.getUserIdentity();

  if (wheel.ownerId && identity && identity.tokenIdentifier === wheel.ownerId) {
    return "owner";
  }

  if (!wheel.ownerId && wheel.sessionId === sessionId) {
    return "owner";
  }

  if (wheel.accessLevel === "editable") {
    return "editor";
  }

  return "viewer";
}
```

- [ ] **Step 2: Commit**

```bash
git add convex/lib/access.ts
git commit -m "feat: add wheel access control helper"
```

---

## Task 4: Wheel Queries and Mutations

**Files:**
- Create: `convex/wheels.ts`

- [ ] **Step 1: Create wheel queries**

```typescript
// convex/wheels.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { generateSlug } from "./lib/slug";
import { checkWheelAccess } from "./lib/access";

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("wheels")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
  },
});

export const getMyWheels = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    const sessionWheels = await ctx.db
      .query("wheels")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .take(100);

    if (!identity) return sessionWheels;

    const ownedWheels = await ctx.db
      .query("wheels")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", identity.tokenIdentifier))
      .take(100);

    const seen = new Set<string>();
    const combined = [];
    for (const w of [...ownedWheels, ...sessionWheels]) {
      if (!seen.has(w._id)) {
        seen.add(w._id);
        combined.push(w);
      }
    }
    return combined;
  },
});
```

- [ ] **Step 2: Create wheel mutations**

Add to the same file:

```typescript
export const create = mutation({
  args: { name: v.string(), sessionId: v.string() },
  handler: async (ctx, args) => {
    let slug = generateSlug();
    let existing = await ctx.db
      .query("wheels")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    while (existing) {
      slug = generateSlug();
      existing = await ctx.db
        .query("wheels")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
    }

    const identity = await ctx.auth.getUserIdentity();

    await ctx.db.insert("wheels", {
      name: args.name,
      slug,
      ownerId: identity?.tokenIdentifier,
      sessionId: args.sessionId,
      accessLevel: "view_and_spin",
    });

    return slug;
  },
});

export const update = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    name: v.optional(v.string()),
    accessLevel: v.optional(
      v.union(v.literal("view_and_spin"), v.literal("editable"))
    ),
  },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const updates: Record<string, string> = {};
    if (args.name !== undefined) updates.name = args.name;
    if (args.accessLevel !== undefined) updates.accessLevel = args.accessLevel;

    await ctx.db.patch(args.wheelId, updates);
  },
});

export const remove = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    for (const entry of entries) {
      await ctx.db.delete(entry._id);
    }

    const history = await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    for (const h of history) {
      await ctx.db.delete(h._id);
    }

    await ctx.db.delete(args.wheelId);
  },
});

export const claimWheels = mutation({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Must be signed in to claim wheels");

    const unclaimed = await ctx.db
      .query("wheels")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .take(100);

    let claimed = 0;
    for (const wheel of unclaimed) {
      if (!wheel.ownerId) {
        await ctx.db.patch(wheel._id, {
          ownerId: identity.tokenIdentifier,
        });
        claimed++;
      }
    }
    return claimed;
  },
});
```

- [ ] **Step 3: Commit**

```bash
git add convex/wheels.ts
git commit -m "feat: add wheel queries and mutations"
```

---

## Task 5: Entry Queries and Mutations

**Files:**
- Create: `convex/entries.ts`

- [ ] **Step 1: Create entry query**

```typescript
// convex/entries.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { checkWheelAccess } from "./lib/access";

export const getByWheel = query({
  args: { wheelId: v.id("wheels") },
  handler: async (ctx, args) => {
    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    return entries.sort((a, b) => a.order - b.order);
  },
});
```

- [ ] **Step 2: Create entry mutations**

Add to the same file:

```typescript
async function requireEditAccess(
  ctx: Parameters<typeof checkWheelAccess>[0],
  wheelId: Parameters<typeof checkWheelAccess>[1]["_id"],
  sessionId: string
) {
  const wheel = await ctx.db.get(wheelId);
  if (!wheel) throw new Error("Wheel not found");
  const access = await checkWheelAccess(ctx, wheel, sessionId);
  if (access === "viewer" || access === "none") {
    throw new Error("Not authorized to edit");
  }
  return wheel;
}

export const add = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    names: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const existing = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);
    let maxOrder = existing.reduce((max, e) => Math.max(max, e.order), -1);

    const ids = [];
    for (const name of args.names) {
      maxOrder++;
      const id = await ctx.db.insert("entries", {
        wheelId: args.wheelId,
        name,
        hitCount: 0,
        order: maxOrder,
      });
      ids.push(id);
    }
    return ids;
  },
});

export const remove = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    entryId: v.id("entries"),
  },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);
    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.wheelId !== args.wheelId) {
      throw new Error("Entry not found");
    }
    await ctx.db.delete(args.entryId);
  },
});

export const shuffle = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    const indices = entries.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    for (let i = 0; i < entries.length; i++) {
      await ctx.db.patch(entries[i]._id, { order: indices[i] });
    }
  },
});

export const resetHitCounts = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const entry of entries) {
      if (entry.hitCount !== 0) {
        await ctx.db.patch(entry._id, { hitCount: 0 });
      }
    }
  },
});

export const clear = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    await requireEditAccess(ctx, args.wheelId, args.sessionId);

    const entries = await ctx.db
      .query("entries")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const entry of entries) {
      await ctx.db.delete(entry._id);
    }
  },
});
```

- [ ] **Step 3: Commit**

```bash
git add convex/entries.ts
git commit -m "feat: add entry queries and mutations"
```

---

## Task 6: Spin History Queries and Mutations

**Files:**
- Create: `convex/spinHistory.ts`

- [ ] **Step 1: Create spin history functions**

```typescript
// convex/spinHistory.ts
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { checkWheelAccess } from "./lib/access";

export const getByWheel = query({
  args: { wheelId: v.id("wheels") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .order("desc")
      .take(50);
  },
});

export const recordSpin = mutation({
  args: {
    wheelId: v.id("wheels"),
    sessionId: v.string(),
    entryId: v.id("entries"),
  },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access === "none") throw new Error("Not authorized");

    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.wheelId !== args.wheelId) {
      throw new Error("Entry not found on this wheel");
    }

    await ctx.db.patch(args.entryId, { hitCount: entry.hitCount + 1 });

    await ctx.db.insert("spinHistory", {
      wheelId: args.wheelId,
      winnerName: entry.name,
      timestamp: Date.now(),
    });
  },
});

export const clear = mutation({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) throw new Error("Wheel not found");

    const access = await checkWheelAccess(ctx, wheel, args.sessionId);
    if (access !== "owner") throw new Error("Not authorized");

    const history = await ctx.db
      .query("spinHistory")
      .withIndex("by_wheelId", (q) => q.eq("wheelId", args.wheelId))
      .take(500);

    for (const h of history) {
      await ctx.db.delete(h._id);
    }
  },
});
```

- [ ] **Step 2: Commit**

```bash
git add convex/spinHistory.ts
git commit -m "feat: add spin history queries and mutations"
```

---

## Task 7: Session ID Hook

**Files:**
- Create: `src/hooks/useSessionId.ts`

- [ ] **Step 1: Create useSessionId hook**

```typescript
// src/hooks/useSessionId.ts
"use client";

import { useState } from "react";

const SESSION_KEY = "haven-session-id";

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function useSessionId(): string {
  const [sessionId] = useState(getOrCreateSessionId);
  return sessionId;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useSessionId.ts
git commit -m "feat: add useSessionId hook"
```

---

## Task 8: Claim Wheels Hook

**Files:**
- Create: `src/hooks/useClaimWheels.ts`

- [ ] **Step 1: Create useClaimWheels hook**

```typescript
// src/hooks/useClaimWheels.ts
"use client";

import { useEffect, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";

export function useClaimWheels(sessionId: string) {
  const { isSignedIn } = useAuth();
  const claimWheels = useMutation(api.wheels.claimWheels);
  const claimed = useRef(false);

  useEffect(() => {
    if (isSignedIn && sessionId && !claimed.current) {
      claimed.current = true;
      claimWheels({ sessionId });
    }
  }, [isSignedIn, sessionId, claimWheels]);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useClaimWheels.ts
git commit -m "feat: add useClaimWheels hook for sign-in auto-claim"
```

---

## Task 9: Provider Setup in Layout

**Files:**
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Replace ClerkProvider with ConvexProviderWithClerk**

Replace the entire contents of `src/app/layout.tsx`:

```tsx
// src/app/layout.tsx
import type { Metadata } from "next";
import { Open_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Spin the Wheel | Haven",
  description: "Haven's internal spin-the-wheel app for team fun",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${openSans.variable} h-full antialiased`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Anybody:wght@100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Create Providers client component**

```tsx
// src/app/providers.tsx
"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { ConvexReactClient } from "convex/react";
import { ReactNode } from "react";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        {children}
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
```

- [ ] **Step 3: Verify the app still loads**

Run: `npm run dev`
Open browser, confirm page loads without errors. Clerk auth still works.

- [ ] **Step 4: Commit**

```bash
git add src/app/layout.tsx src/app/providers.tsx
git commit -m "feat: wire up ConvexProviderWithClerk in layout"
```

---

## Task 10: Configure Convex Auth with Clerk

**Files:**
- Create: `convex/auth.config.ts`

Convex needs this file to validate Clerk JWTs. Without it, `ctx.auth.getUserIdentity()` always returns `null`.

- [ ] **Step 1: Create auth config**

```typescript
// convex/auth.config.ts
export default {
  providers: [
    {
      domain: "https://eternal-kingfish-58.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
};
```

The domain comes from the Clerk publishable key (already decoded: `eternal-kingfish-58.clerk.accounts.dev`).

- [ ] **Step 2: Configure Clerk JWT template**

The user needs to create a JWT template in the Clerk Dashboard:
1. Go to Clerk Dashboard → JWT Templates → New Template → Convex
2. Set the Issuer domain to match the Clerk domain
3. Copy the Issuer URL — it should match the `domain` above

This step is manual — cannot be automated.

- [ ] **Step 3: Push schema and auth config**

Run: `npx convex dev --once`
Expected: Auth config and schema pushed successfully.

- [ ] **Step 4: Commit**

```bash
git add convex/auth.config.ts
git commit -m "feat: add Convex auth config for Clerk JWT validation"
```

---

## Task 11: Wheel Dashboard (Home Page)

**Files:**
- Create: `src/components/WheelDashboard.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Create WheelDashboard component**

```tsx
// src/components/WheelDashboard.tsx
"use client";

import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useSessionId } from "@/hooks/useSessionId";
import { useClaimWheels } from "@/hooks/useClaimWheels";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import HavenLogo from "./HavenLogo";

export default function WheelDashboard() {
  const sessionId = useSessionId();
  useClaimWheels(sessionId);
  const router = useRouter();
  const wheels = useQuery(api.wheels.getMyWheels, { sessionId });
  const createWheel = useMutation(api.wheels.create);
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const slug = await createWheel({
        name: "Untitled Wheel",
        sessionId,
      });
      router.push(`/wheel/${slug}`);
    } finally {
      setCreating(false);
    }
  };

  const sorted = wheels
    ? [...wheels].sort((a, b) => b._creationTime - a._creationTime)
    : null;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <header
        className="relative z-50 w-full py-4 px-6 flex items-center justify-between animate-fade-in-up"
        style={{ borderBottom: "1px solid var(--haven-cloud)" }}
      >
        <div className="flex items-center gap-3">
          <HavenLogo className="h-10 w-auto" />
          <div className="w-px h-6 bg-haven-cloud" />
          <span
            className="font-display text-haven-blue tracking-tight"
            style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
          >
            Spin the Wheel
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Show when="signed-out">
            <SignInButton>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
                  text-white transition-colors duration-150"
                style={{ fontWeight: 650, background: "var(--haven-blue)" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--haven-blue-dark)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "var(--haven-blue)")}
              >
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton
              appearance={{ elements: { avatarBox: "w-8 h-8" } }}
            />
          </Show>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 lg:p-10 max-w-[900px] mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <h1
            className="font-display text-haven-navy tracking-tight"
            style={{ fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 775 }}
          >
            Your Wheels
          </h1>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white
              bg-haven-blue hover:bg-haven-blue-dark active:scale-[0.98]
              transition-all duration-150 disabled:opacity-50"
            style={{ fontWeight: 650 }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            New Wheel
          </button>
        </div>

        {sorted === null ? (
          <div className="text-center py-12 text-haven-rain">Loading...</div>
        ) : sorted.length === 0 ? (
          <div className="text-center py-20 animate-fade-in-up">
            <p className="text-haven-storm text-lg mb-4">No wheels yet</p>
            <button
              onClick={handleCreate}
              disabled={creating}
              className="px-6 py-3 rounded-lg text-white
                bg-haven-blue hover:bg-haven-blue-dark
                transition-colors duration-150 disabled:opacity-50"
              style={{ fontWeight: 650 }}
            >
              Create your first wheel
            </button>
          </div>
        ) : (
          <div className="grid gap-3">
            {sorted.map((wheel) => (
              <button
                key={wheel._id}
                onClick={() => router.push(`/wheel/${wheel.slug}`)}
                className="group flex items-center gap-4 p-4 rounded-xl bg-white
                  border border-haven-cloud hover:border-haven-blue/30
                  hover:shadow-md transition-all duration-200 text-left"
              >
                <div className="flex-1 min-w-0">
                  <p
                    className="text-foreground truncate"
                    style={{ fontWeight: 650, fontSize: "16px" }}
                  >
                    {wheel.name}
                  </p>
                  <p className="text-xs text-haven-rain mt-0.5">
                    {formatRelativeTime(wheel._creationTime)}
                  </p>
                </div>
                <svg
                  width="16" height="16" viewBox="0 0 16 16" fill="none"
                  className="text-haven-rain group-hover:text-haven-blue transition-colors shrink-0"
                >
                  <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}
```

- [ ] **Step 2: Replace page.tsx with dashboard**

Replace the entire contents of `src/app/page.tsx`:

```tsx
// src/app/page.tsx
import WheelDashboard from "@/components/WheelDashboard";

export default function Home() {
  return <WheelDashboard />;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/WheelDashboard.tsx src/app/page.tsx
git commit -m "feat: add wheel dashboard as home page"
```

---

## Task 12: Share Button and Access Level Toggle

**Files:**
- Create: `src/components/ShareButton.tsx`
- Create: `src/components/AccessLevelToggle.tsx`

- [ ] **Step 1: Create ShareButton**

```tsx
// src/components/ShareButton.tsx
"use client";

import { useState } from "react";

export default function ShareButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const url = `${window.location.origin}/wheel/${slug}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
        text-haven-blue bg-haven-ice hover:bg-haven-sky/30
        transition-colors duration-150"
      style={{ fontWeight: 650 }}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
        <path d="M5 9l4-4M5.5 5.5L3.7 7.3a2 2 0 0 0 2.8 2.8l1.8-1.8M8.5 8.5l1.8-1.8a2 2 0 0 0-2.8-2.8L5.7 5.7"
          stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
      {copied ? "Copied!" : "Share"}
    </button>
  );
}
```

- [ ] **Step 2: Create AccessLevelToggle**

```tsx
// src/components/AccessLevelToggle.tsx
"use client";

interface AccessLevelToggleProps {
  accessLevel: "view_and_spin" | "editable";
  onChange: (level: "view_and_spin" | "editable") => void;
  disabled: boolean;
}

export default function AccessLevelToggle({
  accessLevel,
  onChange,
  disabled,
}: AccessLevelToggleProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-haven-storm">Visitors can:</span>
      <div className="flex rounded-md overflow-hidden border border-haven-cloud">
        <button
          onClick={() => onChange("view_and_spin")}
          disabled={disabled}
          className={`px-2.5 py-1 text-xs transition-colors duration-150 disabled:opacity-40
            ${accessLevel === "view_and_spin"
              ? "bg-haven-blue text-white"
              : "bg-white text-haven-storm hover:bg-haven-fog"
            }`}
          style={{ fontWeight: 650 }}
        >
          Spin only
        </button>
        <button
          onClick={() => onChange("editable")}
          disabled={disabled}
          className={`px-2.5 py-1 text-xs transition-colors duration-150 disabled:opacity-40
            ${accessLevel === "editable"
              ? "bg-haven-blue text-white"
              : "bg-white text-haven-storm hover:bg-haven-fog"
            }`}
          style={{ fontWeight: 650 }}
        >
          Edit
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/ShareButton.tsx src/components/AccessLevelToggle.tsx
git commit -m "feat: add ShareButton and AccessLevelToggle components"
```

---

## Task 13: Wheel Page

This is the main wheel page at `/wheel/:slug`. It replaces the old single-page app with a Convex-backed version. Reuses existing components (SpinWheel, NameList, SpinHistory, WinnerModal, Celebration3D) with minimal prop changes.

**Prerequisite:** Add `getAccessLevel` query to `convex/wheels.ts` first — the wheel page needs server-side access level checks (can't compare `tokenIdentifier` on the client).

**Files:**
- Modify: `convex/wheels.ts` (add `getAccessLevel` query)
- Create: `src/app/wheel/[slug]/page.tsx`
- Modify: `src/components/SpinWheel.tsx` (add `canSpin` prop)
- Modify: `src/components/NameList.tsx` (add `canEdit` prop)
- Modify: `src/components/WinnerModal.tsx` (add `canRemove` prop)

- [ ] **Step 1: Add getAccessLevel query to convex/wheels.ts**

Add to `convex/wheels.ts`:

```typescript
export const getAccessLevel = query({
  args: { wheelId: v.id("wheels"), sessionId: v.string() },
  handler: async (ctx, args) => {
    const wheel = await ctx.db.get(args.wheelId);
    if (!wheel) return "none" as const;
    return await checkWheelAccess(ctx, wheel, args.sessionId);
  },
});
```

- [ ] **Step 3: Add canSpin prop to SpinWheel**

In `src/components/SpinWheel.tsx`, change the interface and destructuring:

Replace:
```typescript
interface SpinWheelProps {
  entries: WheelEntry[];
  onSpinEnd: (winner: WheelEntry) => void;
  spinning: boolean;
  onSpinStart: () => void;
}
```

With:
```typescript
interface SpinWheelProps {
  entries: WheelEntry[];
  onSpinEnd: (winner: WheelEntry) => void;
  spinning: boolean;
  onSpinStart: () => void;
  canSpin?: boolean;
}
```

Replace:
```typescript
export default function SpinWheel({
  entries,
  onSpinEnd,
  spinning,
  onSpinStart,
}: SpinWheelProps) {
```

With:
```typescript
export default function SpinWheel({
  entries,
  onSpinEnd,
  spinning,
  onSpinStart,
  canSpin = true,
}: SpinWheelProps) {
```

Replace the handleSpin function:
```typescript
  const handleSpin = () => {
    if (spinning || entries.length < 2) return;
    lastSegRef.current = -1;
    onSpinStart();
  };
```

With:
```typescript
  const handleSpin = () => {
    if (spinning || entries.length < 2 || !canSpin) return;
    lastSegRef.current = -1;
    onSpinStart();
  };
```

In the button's disabled prop, replace:
```
disabled={spinning || entries.length < 2}
```
With:
```
disabled={spinning || entries.length < 2 || !canSpin}
```

- [ ] **Step 4: Add canEdit prop to NameList**

In `src/components/NameList.tsx`, change the interface:

Replace:
```typescript
interface NameListProps {
  entries: WheelEntry[];
  onAdd: (names: string[]) => void;
  onRemove: (id: string) => void;
  onShuffle: () => void;
  onReset: () => void;
  onClear: () => void;
  disabled: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
}
```

With:
```typescript
interface NameListProps {
  entries: WheelEntry[];
  onAdd: (names: string[]) => void;
  onRemove: (id: string) => void;
  onShuffle: () => void;
  onReset: () => void;
  onClear: () => void;
  disabled: boolean;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  canEdit?: boolean;
}
```

Update destructuring to add `canEdit = true`:
```typescript
export default function NameList({
  entries,
  onAdd,
  onRemove,
  onShuffle,
  onReset,
  onClear,
  disabled,
  editing,
  onEditingChange,
  canEdit = true,
}: NameListProps) {
```

Wrap the Edit button to only show when `canEdit`:
Replace:
```tsx
          <button
            onClick={() => onEditingChange(!editing)}
            disabled={disabled}
```
With:
```tsx
          {canEdit && <button
            onClick={() => onEditingChange(!editing)}
            disabled={disabled}
```

And close the conditional after the button's closing tag. Find the button's closing `</button>` (the one with `{editing ? "Done" : "Edit"}`) and add `}` after it:
```tsx
          </button>}
```

- [ ] **Step 5: Add canRemove prop to WinnerModal**

In `src/components/WinnerModal.tsx`, change the interface:

Replace:
```typescript
interface WinnerModalProps {
  winner: WheelEntry | null;
  onClose: () => void;
  onSpinAgain: () => void;
  onRemoveWinner: () => void;
}
```

With:
```typescript
interface WinnerModalProps {
  winner: WheelEntry | null;
  onClose: () => void;
  onSpinAgain: () => void;
  onRemoveWinner: () => void;
  canRemove?: boolean;
}
```

Update destructuring:
```typescript
export default function WinnerModal({
  winner,
  onClose,
  onSpinAgain,
  onRemoveWinner,
  canRemove = true,
}: WinnerModalProps) {
```

Conditionally render the "Remove & Spin" button. Replace:
```tsx
            <button
              onClick={onRemoveWinner}
              className="w-full py-3 rounded-lg
                text-haven-red bg-red-50 hover:bg-red-100
                active:scale-[0.98]
                transition-all duration-150"
              style={{ fontWeight: 650 }}
            >
              Remove &amp; Spin
            </button>
```

With:
```tsx
            {canRemove && (
              <button
                onClick={onRemoveWinner}
                className="w-full py-3 rounded-lg
                  text-haven-red bg-red-50 hover:bg-red-100
                  active:scale-[0.98]
                  transition-all duration-150"
                style={{ fontWeight: 650 }}
              >
                Remove &amp; Spin
              </button>
            )}
```

- [ ] **Step 6: Commit component updates**

```bash
git add convex/wheels.ts src/components/SpinWheel.tsx src/components/NameList.tsx src/components/WinnerModal.tsx
git commit -m "feat: add getAccessLevel query and access control props to components"
```

- [ ] **Step 7: Create the wheel page**

```tsx
// src/app/wheel/[slug]/page.tsx
"use client";

import { use, useState, useCallback, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { useSessionId } from "@/hooks/useSessionId";
import { useClaimWheels } from "@/hooks/useClaimWheels";
import { WheelEntry } from "@/lib/weighting";
import SpinWheel from "@/components/SpinWheel";
import NameList from "@/components/NameList";
import SpinHistory from "@/components/SpinHistory";
import WinnerModal from "@/components/WinnerModal";
import Celebration3D from "@/components/Celebration3D";
import HavenLogo from "@/components/HavenLogo";
import ShareButton from "@/components/ShareButton";
import AccessLevelToggle from "@/components/AccessLevelToggle";
import { Show, SignInButton, UserButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function WheelPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const sessionId = useSessionId();
  useClaimWheels(sessionId);
  const router = useRouter();

  const wheel = useQuery(api.wheels.getBySlug, { slug });
  const rawEntries = useQuery(
    api.entries.getByWheel,
    wheel ? { wheelId: wheel._id } : "skip"
  );
  const rawHistory = useQuery(
    api.spinHistory.getByWheel,
    wheel ? { wheelId: wheel._id } : "skip"
  );

  const addEntries = useMutation(api.entries.add);
  const removeEntry = useMutation(api.entries.remove);
  const shuffleEntries = useMutation(api.entries.shuffle);
  const resetHitCounts = useMutation(api.entries.resetHitCounts);
  const clearEntries = useMutation(api.entries.clear);
  const recordSpin = useMutation(api.spinHistory.recordSpin);
  const clearHistory = useMutation(api.spinHistory.clear);
  const updateWheel = useMutation(api.wheels.update);
  const deleteWheel = useMutation(api.wheels.remove);

  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const accessLevel = useQuery(
    api.wheels.getAccessLevel,
    wheel ? { wheelId: wheel._id, sessionId } : "skip"
  );

  const winnerEntryIdRef = useRef<Id<"entries"> | null>(null);

  if (wheel === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--background)" }}>
        <p className="text-haven-rain">Loading...</p>
      </div>
    );
  }

  if (wheel === null) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: "var(--background)" }}>
        <p className="text-haven-storm text-lg" style={{ fontWeight: 650 }}>Wheel not found</p>
        <button
          onClick={() => router.push("/")}
          className="px-4 py-2 rounded-lg text-white bg-haven-blue hover:bg-haven-blue-dark transition-colors"
          style={{ fontWeight: 650 }}
        >
          Go home
        </button>
      </div>
    );
  }

  const canEdit = accessLevel === "owner" || accessLevel === "editor";
  const canSpin = accessLevel !== "none";
  const canManage = accessLevel === "owner";

  const entries: WheelEntry[] = (rawEntries ?? []).map((e) => ({
    id: e._id,
    name: e.name,
    hitCount: e.hitCount,
  }));

  const entryIdMap = new Map(
    (rawEntries ?? []).map((e) => [e._id as string, e._id])
  );

  const history = (rawHistory ?? []).map((h) => ({
    name: h.winnerName,
    timestamp: h.timestamp,
  }));

  const handleAdd = async (names: string[]) => {
    await addEntries({ wheelId: wheel._id, sessionId, names });
  };

  const handleRemove = async (id: string) => {
    const entryId = entryIdMap.get(id);
    if (!entryId) return;
    await removeEntry({ wheelId: wheel._id, sessionId, entryId });
  };

  const handleShuffle = () => {
    shuffleEntries({ wheelId: wheel._id, sessionId });
  };

  const handleReset = () => {
    resetHitCounts({ wheelId: wheel._id, sessionId });
  };

  const handleClear = () => {
    clearEntries({ wheelId: wheel._id, sessionId });
  };

  const handleSpinStart = () => {
    setSpinning(true);
    setWinner(null);
    setShowCelebration(false);
  };

  const handleSpinEnd = (winner: WheelEntry) => {
    setSpinning(false);
    const entryId = entryIdMap.get(winner.id);
    if (entryId) {
      winnerEntryIdRef.current = entryId;
      recordSpin({ wheelId: wheel._id, sessionId, entryId });
    }
    setWinner({ ...winner, hitCount: winner.hitCount + 1 });
    setShowCelebration(true);
  };

  const handleCloseWinner = () => {
    setWinner(null);
    setShowCelebration(false);
  };

  const handleSpinAgain = () => {
    setWinner(null);
    setShowCelebration(false);
  };

  const handleRemoveWinner = () => {
    if (winner && winnerEntryIdRef.current) {
      removeEntry({
        wheelId: wheel._id,
        sessionId,
        entryId: winnerEntryIdRef.current,
      });
      setWinner(null);
      setShowCelebration(false);
    }
  };

  const handleClearHistory = () => {
    clearHistory({ wheelId: wheel._id, sessionId });
  };

  const handleAccessLevelChange = (level: "view_and_spin" | "editable") => {
    updateWheel({ wheelId: wheel._id, sessionId, accessLevel: level });
  };

  const handleDeleteWheel = async () => {
    await deleteWheel({ wheelId: wheel._id, sessionId });
    router.push("/");
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      <header
        className="relative z-50 w-full py-4 px-6 flex items-center justify-between animate-fade-in-up"
        style={{ borderBottom: "1px solid var(--haven-cloud)" }}
      >
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/")} className="shrink-0">
            <HavenLogo className="h-10 w-auto" />
          </button>
          <div className="w-px h-6 bg-haven-cloud" />
          <span
            className="font-display text-haven-blue tracking-tight truncate"
            style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
          >
            {wheel.name}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {entries.some((e) => e.hitCount > 0) && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-haven-storm">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M7 3.5V7.5L9.5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              Mario Kart mode active
            </div>
          )}
          <ShareButton slug={slug} />
          <div className="w-px h-6 bg-haven-cloud" />
          <Show when="signed-out">
            <SignInButton>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md
                  text-white transition-colors duration-150"
                style={{ fontWeight: 650, background: "var(--haven-blue)" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "var(--haven-blue-dark)")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "var(--haven-blue)")}
              >
                Sign in
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton
              appearance={{ elements: { avatarBox: "w-8 h-8" } }}
            />
          </Show>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-6 lg:gap-10 p-4 sm:p-6 lg:p-10 max-w-[1400px] mx-auto w-full">
        <section className="flex-1 flex items-center justify-center animate-scale-in">
          <SpinWheel
            entries={entries}
            onSpinEnd={handleSpinEnd}
            spinning={spinning}
            onSpinStart={handleSpinStart}
            canSpin={canSpin}
          />
        </section>

        <aside className="w-full lg:w-[360px] xl:w-[400px] shrink-0 flex flex-col gap-6">
          {canManage && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <AccessLevelToggle
                accessLevel={wheel.accessLevel}
                onChange={handleAccessLevelChange}
                disabled={spinning}
              />
              {!confirmDelete ? (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs text-haven-rain hover:text-haven-red transition-colors"
                  style={{ fontWeight: 650 }}
                >
                  Delete wheel
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDeleteWheel}
                    className="text-xs text-white bg-haven-red px-2 py-1 rounded hover:opacity-80"
                    style={{ fontWeight: 650 }}
                  >
                    Confirm delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-haven-storm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          <NameList
            entries={entries}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onShuffle={handleShuffle}
            onReset={handleReset}
            onClear={handleClear}
            disabled={spinning}
            editing={editing}
            onEditingChange={setEditing}
            canEdit={canEdit}
          />
          <SpinHistory
            history={history}
            onClear={handleClearHistory}
            canUndo={false}
            onUndo={() => {}}
          />

          {entries.some((e) => e.hitCount > 0) && (
            <div
              className="rounded-xl p-4 animate-fade-in-up"
              style={{
                background: "var(--haven-sand)",
                border: "1px solid var(--haven-cloud)",
              }}
            >
              <h3 className="font-display text-haven-navy text-sm mb-2" style={{ fontWeight: 650 }}>
                Weighting
              </h3>
              <p className="text-xs text-haven-storm leading-relaxed">
                Mario Kart rules active. Those selected fewer times get a bigger
                slice next spin. Nobody escapes forever.
              </p>
              <div className="mt-3 space-y-1">
                {[...entries]
                  .sort((a, b) => a.hitCount - b.hitCount)
                  .slice(0, 5)
                  .map((e) => (
                    <div key={e.id} className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-foreground truncate flex-1">
                        {e.name}
                      </span>
                      <span className="text-haven-storm tabular-nums">
                        {e.hitCount}x
                      </span>
                      <div className="w-16 h-1.5 rounded-full bg-haven-cloud overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(
                              10,
                              100 -
                                (e.hitCount /
                                  Math.max(1, Math.max(...entries.map((x) => x.hitCount)))) *
                                  80
                            )}%`,
                            background: "var(--haven-blue)",
                          }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </aside>
      </main>

      <Celebration3D active={showCelebration} />
      <WinnerModal
        winner={winner}
        onClose={handleCloseWinner}
        onSpinAgain={handleSpinAgain}
        onRemoveWinner={handleRemoveWinner}
        canRemove={canEdit}
      />
    </div>
  );
}
```

- [ ] **Step 8: Commit wheel page**

```bash
git add src/app/wheel/[slug]/page.tsx
git commit -m "feat: add wheel page with Convex-backed state"
```

---

## Task 14: Cleanup Old Files

**Files:**
- Delete: `src/lib/storage.ts`
- Delete: `src/components/WheelSelector.tsx`

- [ ] **Step 1: Remove old localStorage storage module**

```bash
git rm src/lib/storage.ts
```

- [ ] **Step 2: Remove old WheelSelector component**

```bash
git rm src/components/WheelSelector.tsx
```

- [ ] **Step 3: Commit**

```bash
git commit -m "chore: remove localStorage storage module and WheelSelector"
```

---

## Task 15: Integration Test — Manual Verification

- [ ] **Step 1: Start Convex dev server**

Run in one terminal: `npx convex dev`

- [ ] **Step 2: Start Next.js dev server**

Run in another terminal: `npm run dev`

- [ ] **Step 3: Test anonymous flow**

1. Open `http://localhost:3000` — should see empty dashboard
2. Click "New Wheel" — should redirect to `/wheel/<slug>`
3. Add some names (individual + bulk add)
4. Spin the wheel — winner should appear, history should update
5. Share button should copy URL
6. Open the URL in an incognito window — should see wheel as viewer (spin only, no edit)

- [ ] **Step 4: Test sign-in claim**

1. In the original window (anonymous), note the wheel
2. Sign in via Clerk
3. Wheel should still be accessible — now owned by your account
4. Open dashboard — wheel should appear in your list

- [ ] **Step 5: Test access levels**

1. On an owned wheel, toggle access level to "editable"
2. In incognito window, reload — should now be able to add/remove names
3. Toggle back to "view_and_spin" — incognito should only be able to spin

- [ ] **Step 6: Test wheel deletion**

1. Click "Delete wheel" — confirm
2. Should redirect to dashboard
3. Wheel gone from list

---

## Task 16: Wheel Name Editing

The wheel page header shows the wheel name but doesn't let owners rename it. Add inline editing.

**Files:**
- Modify: `src/app/wheel/[slug]/page.tsx`

- [ ] **Step 1: Add inline name editing to wheel page header**

In the header, replace the static wheel name span:

```tsx
          <span
            className="font-display text-haven-blue tracking-tight truncate"
            style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
          >
            {wheel.name}
          </span>
```

With an editable version. Add state at the top of the component:

```typescript
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
```

And replace the span with:

```tsx
          {editingName && canManage ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = nameValue.trim();
                if (trimmed && trimmed !== wheel.name) {
                  updateWheel({ wheelId: wheel._id, sessionId, name: trimmed });
                }
                setEditingName(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                type="text"
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                onBlur={() => setEditingName(false)}
                className="font-display text-haven-blue tracking-tight bg-transparent
                  border-b-2 border-haven-blue focus:outline-none"
                style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
              />
            </form>
          ) : (
            <button
              onClick={() => {
                if (canManage) {
                  setNameValue(wheel.name);
                  setEditingName(true);
                }
              }}
              className={`font-display text-haven-blue tracking-tight truncate ${
                canManage ? "hover:underline cursor-pointer" : ""
              }`}
              style={{ fontSize: "clamp(14px, 2vw, 18px)", fontWeight: 650 }}
              disabled={!canManage}
            >
              {wheel.name}
            </button>
          )}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/wheel/[slug]/page.tsx
git commit -m "feat: add inline wheel name editing for owners"
```

---

## Task 17: Final Build Check

- [ ] **Step 1: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: No errors.

- [ ] **Step 3: Run production build**

Run: `npm run build`
Expected: Build succeeds.

- [ ] **Step 4: Fix any issues found, commit**

If there are errors, fix them and commit with an appropriate message.
