# Performance & Best Practices (Web)

> Prioritized audit against Vercel React best practices. Each item links to the affected file.

## P0 — Critical (fix soon)

_(none remaining)_

## P1 — High (address in next sprint)

_(none remaining)_

## P2 — Medium (schedule when feasible)

- [x] **[web] Entire app is `'use client'` + `ssr: false` — no server rendering** — `web/app/**/page.tsx`
      Every page shell is client-only; nothing renders until the JS bundle hydrates, hurting FCP. Pages like analytics and tasks could ship a server-rendered skeleton/layout while data loads client-side via Suspense boundaries. (`async-suspense-boundaries`, `server-parallel-fetching`)

## P3 — Low / Quick wins (can be cleaned up anytime)

_(none remaining)_
