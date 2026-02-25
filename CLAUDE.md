# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# ScopeIt

A task management app with mobile (React Native/Expo) and web (Next.js) clients sharing code via a monorepo.

## Monorepo Structure

npm workspaces with three packages:

```
mobile/          # Expo/React Native app
  app/           # Expo Router screens (file-based routing)
    (auth)/      # Auth screens
    (modals)/    # Modal screens
    (screens)/   # Main screens
    (tabs)/      # Tab navigation
  components/    # Mobile UI components
  constants/     # Colors, layout, task status enums
  contexts/      # React Context providers (Auth, Tasks)
  lib/           # Supabase client, theme, cn helper
  services/      # External service integrations
  utils/         # Helper functions
  assets/        # Images, fonts

web/             # Next.js web app
  app/           # Next.js App Router pages
  components/    # Web UI components
  contexts/      # Web-specific context providers
  lib/           # Supabase SSR client, utilities

shared/          # Shared code across mobile and web
  constants/     # Shared constants (colors, tasks)
  hooks/         # Shared hooks (useTasks, useTags, useProjects)
  services/      # Shared service integrations
  types/         # TypeScript types (Supabase generated types, task types)
  utils/         # Shared utilities (time, accuracy)

supabase/        # Supabase config, migrations, edge functions
```

## Tech Stack

### Mobile (`mobile/`)
- **Framework**: Expo SDK 54 with Expo Router
- **Language**: TypeScript (strict mode)
- **UI**: React Native + NativeWind (TailwindCSS)
- **State**: React Context (`AuthContext`, `TasksContext`)

### Web (`web/`)
- **Framework**: Next.js 16 (App Router, Turbopack)
- **Language**: TypeScript (strict mode)
- **UI**: React + Tailwind CSS v4
- **Charts**: Recharts
- **Auth**: Supabase SSR (`@supabase/ssr`)

### Shared
- **Backend**: Supabase (auth, database, edge functions)
- **AI**: Google Gemini via Supabase Edge Function (`analyze-tasks`)

## Commands

Run from the repo root:

### Web
- `npm run web:dev` — Start Next.js dev server
- `npm run web:build` — Production build
- `npm run web:lint` — Lint web app
- `npm run web:typecheck` — TypeScript type check
- `npm run web:format` — Format web app

### Mobile
- `npm run mobile:start` — Start Expo dev server
- `npm run mobile:ios` — Run on iOS
- `npm run mobile:android` — Run on Android
- `npm run mobile:lint` — Lint mobile app
- `npm run mobile:typecheck` — TypeScript type check
- `npm run mobile:format` — Format mobile app

### Testing
- `npm test` — Run all tests (vitest for web/shared + jest for mobile)
- `npm run test:web` — Run web unit tests (vitest)
- `npm run test:shared` — Run shared unit tests (vitest)
- `npm run test:mobile` — Run mobile tests (jest)
- `npm run test:watch` — Watch mode for vitest
- `npm run test:mobile:watch` — Watch mode for jest
- `npm run test:coverage` — Full coverage report
- `npm run test:e2e` — End-to-end tests (Playwright, from `web/playwright.config.ts`)

Tests live in `tests/unit/{web,shared,mobile}/` and `tests/e2e/`.

### Code Quality
- `npm run lint` — Lint all packages
- `npm run lint:fix` — Lint and auto-fix all packages
- `npm run format` — Format all packages
- `npm run fix-all` — Format + lint:fix in one shot

### Shared
- `npm run generate-types` — Regenerate Supabase types into `shared/types/supabase.ts`

### Supabase
- `npm run functions:serve` — Serve edge functions locally
- `npm run functions:deploy` — Deploy edge functions

## Code Style

- **Formatting**: Prettier — single quotes, 100 char print width, trailing commas (es5), bracket same line
- **Linting**: ESLint — `eslint-config-expo` (mobile), `eslint-config-next` (web)
- **Imports**: `@/*` maps to each app's root, `@shared/*` maps to `shared/`
- **Mobile styling**: NativeWind/Tailwind `className`. Theme colors in `mobile/tailwind.config.js`
- **Web styling**: Tailwind CSS v4

## Theme Colors

- Background: `#181922` / Secondary: `#1f2937`
- Primary: `#087f8c`
- Danger: `#EF4444`
- Priority: low `#10b981`, medium `#f59e0b`, high `#EF4444`

## Best Practices

### 1. Look before you build

Before creating anything new — a hook, utility, component, or schema — check whether it already exists. `shared/hooks/` has data-fetching hooks for tasks, tags, task-tags, projects, goals, calendar color mode, and completed-tasks-in-range. `shared/utils/` has time formatting, sorting, filtering, date ranges, and pagination. `shared/validation/` has Zod schemas for task forms. The right move is often to extend an existing utility rather than write a parallel one.

### 2. Components render, logic lives elsewhere

A component file should contain JSX, event handler wiring, and conditional rendering — nothing else. Business logic (calculations, data transformation, sorting, filtering) belongs in `shared/utils/` as pure functions. Stateful logic (Supabase queries, session checks, optimistic updates) belongs in `shared/hooks/`. Validation belongs in `shared/validation/` with Zod. If you find yourself writing a function inside a component that could be tested independently, move it out.

### 3. Keep components small and focused

If a component exceeds ~150 lines or handles more than one visual concern, break it up. The TaskCard is the model: the parent (`mobile/components/TaskCard/index.tsx`) composes six sub-components (`TaskCardHeader`, `TaskCardTags`, `TaskCardActions`, etc.), each receiving 3–5 props and handling exactly one thing. Page-level orchestrators (like `TasksPageContent`) are allowed to be larger — they coordinate hooks and route events to children — but should still delegate all rendering to focused presentational children.

### 4. Hooks own the data layer

All Supabase queries live in `shared/hooks/`. The standard pattern: `loading`/`error`/data state, a `useCallback` fetch gated on `session?.user.id`, optimistic local state updates on success, returning `{ data, error }` tuples from all mutations so callers can handle errors. Don't query Supabase directly inside components or utils. One exception: `shared/utils/fetchCompletedTasksInRange.ts` is a parameterized async utility (it accepts a supabase client) used internally by hooks for paginated queries — it lives in `utils/` rather than `hooks/` because it has no state.

### 5. Follow Supabase patterns

RLS uses direct ownership. Prefer the correlated subquery form `(SELECT auth.uid()) = user_id` over the bare `auth.uid() = user_id` — it avoids re-evaluating the function per row. Every table has a `idx_tablename_user` index for user-scoped queries. Join tables (like `task_tags`) validate ownership via a subquery on the parent table. When writing migrations, follow the existing pattern: enable RLS, add policies for all four operations (SELECT/INSERT/UPDATE/DELETE), add the user index. For large result sets (year-view analytics), use `fetchCompletedTasksInRange` which handles pagination at 1000-row pages — don't assume a single query will return everything.

### 6. Styling and theming

Use theme colors from the constants in this file — never hardcode hex values inline. Mobile uses NativeWind `className` with colors defined in `mobile/tailwind.config.js`. Web uses Tailwind v4. Don't mix the two styling systems; no platform-specific styling or component code belongs in `shared/`.

### 7. Common pitfalls

- `shared/` contains no platform-specific code — no React Native imports, no `Platform.OS` checks. Mobile and web each implement their own contexts and platform-specific wrappers.
- Mobile list rendering uses `FlatList` (not `.map()`); web uses standard React rendering. They look similar but have different APIs — don't assume a component from one platform maps directly to the other.
- Mobile's `SecureStore` has a 2KB limit on Android. The Supabase client in `mobile/lib/supabase.ts` handles this with chunked storage — don't replace or simplify it.

## Environment

- Root `.env` holds Supabase secrets — never commit
- `web/.env.local` holds web-specific env vars — never commit
- `supabase/.env` holds edge function secrets — never commit
- Supabase types auto-generated into `shared/types/supabase.ts`
- iOS and Android native dirs are gitignored (generated via `expo prebuild`)

# Instructions

For every project, write a detailed FOR[cooper].md file that explains the whole project in plain language.

Explain the technical architecture, the structure of the codebase and how the various parts are connected, the technologies used, why we made these technical decisions, and lessons I can learn from it (this should include the bugs we ran into and how we fixed them, potential pitfalls and how to avoid them in the future, new technologies used, how good engineers think and work, best practices, etc).

It should be very engaging to read; don't make it sound like boring technical documentation/textbook. Where appropriate, use analogies and anecdotes to make it more understandable and memorable.
