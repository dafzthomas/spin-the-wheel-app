# Haven Spin the Wheel

An internal team tool for random selection — built for standups, retros, icebreakers, and deciding who buys coffee. Haven-branded with Mario Kart-style fairness weighting so nobody hides forever.

## Features

- **Spin the wheel** — Canvas-rendered wheel with smooth easeOutQuint physics, 6-second spin duration, and segment tick feedback
- **Mario Kart weighting** — Those selected fewer times get a bigger slice on the next spin. The algorithm uses exponential gap bonuses so the distribution self-corrects over time. A weighting panel makes the math transparent
- **Name management** — Add one at a time or bulk paste (newline/comma separated). Shuffle, remove individual entries, reset scores, or clear all
- **Spin history** — Numbered log of past winners
- **3D celebration** — Three.js particle explosion (confetti in Haven brand colors) fires when a winner is selected
- **Winner modal** — Spin Again, Remove & Spin (eliminates the winner and re-spins), or Close
- **Persistent state** — Entries, hit counts, and history survive page reloads via localStorage
- **Accessible** — Full `prefers-reduced-motion` support, keyboard navigation, ARIA labels on interactive elements
- **Responsive** — Works on desktop and mobile; wheel scales fluidly

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS v4**
- **Three.js** — 3D confetti celebration scene
- **HTML5 Canvas** — Wheel rendering and spin animation
- **localStorage** — Client-side persistence

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Brand

Uses Haven's design system colors extracted from [haven.com](https://www.haven.com):

| Token | Hex |
|-------|-----|
| Primary Blue | `#0076b8` |
| Navy | `#1d3e73` |
| Sky | `#80bde0` |
| Ice | `#e5f1f8` |
| Orange | `#ffbb13` |
| Gold | `#ffcf33` |
| Red | `#e0004d` |

Typography: **Anybody** (display) + **Open Sans** (body).

## How Weighting Works

Each entry has a hit count. On every spin, segment sizes are recalculated:

```
weight = 1 + gap * 1.8 + gap^1.4 * 0.5
```

Where `gap = maxHits - thisEntry.hitCount`. Entries that have been selected least get the largest slices. The effect compounds — after several rounds, the person who's been "safe" the longest has a noticeably bigger target.

Reset Scores zeroes all hit counts to restart the fairness tracking.
