# Haven Spin the Wheel

A Haven-branded random-selection tool for standups, retros, and "who's buying coffee" decisions. Mario Kart-style fairness weighting biases toward people who've been picked less often.

Built as a [Lakebed](https://docs.lakebed.dev/) capsule.

## Run locally

```sh
npm install
npx lakebed dev
```

Open <http://localhost:3000>. Multiple identities for testing:

```text
http://localhost:3000/?lakebed_guest=alice
http://localhost:3000/?lakebed_guest=bob
```

## Stack

- Lakebed v0 — runtime + DB + reactive queries
- Preact + TypeScript on the client
- 2D canvas wheel and confetti (no `three`, no `canvas-confetti` — lakebed v0 doesn't allow npm imports inside capsule code)
- Tailwind utility classes (inline; no config file in v0)

## Layout

```
server/index.ts           schema, queries, mutations
client/index.tsx          App, router
client/pages/             Dashboard, WheelPage, NotFound
client/components/        SpinWheel, Confetti, WinnerModal, NameList, ...
shared/                   pure-TS helpers (brand, weighting, slug, types)
```

Spec and design history: `docs/superpowers/specs/`, `docs/superpowers/plans/`.

## Deploy

```sh
npx lakebed deploy        # anonymous preview
npx lakebed claim         # claim, then re-deploy for hosted env
npx lakebed deploy
```

Hosted: <https://spin-the-wheel.lakebed.app>
