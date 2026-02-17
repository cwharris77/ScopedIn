# Monorepo Restructure Design

**Date:** 2026-02-14
**Status:** Approved

## Problem

The repo is partially a monorepo — root `package.json` has workspaces for `web/` and `shared/`, but the mobile (Expo) app's source files live directly at the root alongside monorepo config. This causes confusion, dependency resolution issues (React peer deps not hoisting correctly from shared/), and a messy project structure.

## Solution

Restructure into a clean npm workspaces monorepo with three packages:

- `mobile/` — Expo/React Native app (moved from root)
- `web/` — Next.js app (stays)
- `shared/` — Shared types, hooks, services, utils (stays)

## Target Structure

```
ScopeIt/
├── package.json          # workspaces: ["mobile", "web", "shared"]
├── .gitignore
├── .env
├── CLAUDE.md
├── supabase/
├── docs/
├── mobile/               # Expo app (moved from root)
│   ├── package.json
│   ├── tsconfig.json
│   ├── app.json, babel.config.js, metro.config.js, etc.
│   ├── app/, components/, constants/, contexts/
│   ├── hooks/, lib/, services/, utils/, assets/
├── web/                  # Next.js app
│   ├── package.json, tsconfig.json, next.config.ts
│   ├── app/, components/, contexts/, lib/
└── shared/               # Shared code
    ├── package.json (@scope-it/shared)
    ├── tsconfig.json
    ├── constants/, hooks/, services/, types/, utils/
```

## Key Decisions

- **npm workspaces only** — no Turborepo/Nx; overkill for 3 packages
- Root `package.json` becomes a thin shell with convenience scripts (`web:dev`, `mobile:start`, etc.)
- Path aliases: both `mobile/` and `web/` use `@shared/*` → `../shared/*`
- Supabase config stays at root (it's project-level, not app-specific)
- `.env` stays at root; individual apps have their own `.env.local` if needed
