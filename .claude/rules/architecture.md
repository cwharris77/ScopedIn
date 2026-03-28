# Architecture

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
  validation/    # Zod schemas for task forms

supabase/        # Supabase config, migrations, edge functions
```

## Tech Stack

### Mobile
- Expo SDK 55 with Expo Router
- TypeScript (strict mode)
- React Native + NativeWind (TailwindCSS)
- React Context (`AuthContext`, `TasksContext`)

### Web
- Next.js 16 (App Router, Turbopack)
- TypeScript (strict mode)
- React + Tailwind CSS v4
- Recharts for charts
- Supabase SSR (`@supabase/ssr`)

### Shared
- Supabase (auth, database, edge functions)
- `analyze-tasks` edge function — deterministic `buildInsights()`, no Gemini, no network call
- `extract-tasks` edge function — Pro-only; parses pasted/uploaded document text via Groq and returns `ExtractedTask[]`; `canDocumentIngestion` tier gate enforced both server-side and in UI

## Theme Colors

- Background: `#181922` / Secondary: `#1f2937`
- Primary: `#087f8c`
- Danger: `#EF4444`
- Priority: low `#10b981`, medium `#f59e0b`, high `#EF4444`

Never hardcode hex values inline — use theme constants.

## Observability

- Error tracking: BetterStack Sentry-compatible DSN via `@sentry/react-native` + `@sentry/nextjs`
- Structured logs: `@logtail/browser` (web) + `@logtail/js` (mobile) → `web/lib/logger.ts`, `mobile/lib/logger.ts`
- Env vars: `EXPO_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_BETTERSTACK_TOKEN`, `NEXT_PUBLIC_BETTERSTACK_TOKEN`

## OTA + Force Update

- `expo-updates` — OTA delivery; publish with `eas update --channel production --message "..."`
- `mobile/hooks/useOTAUpdate.ts` — checks on launch, shows `OTASplashOverlay.tsx` while downloading
- `mobile/hooks/useForceUpdate.ts` — reads `android_min_version` from `app_config` Supabase table
- To force a store update: change `android_min_version` in Supabase dashboard

## CI/CD

- EAS Android build: `mobile/.eas/workflows/build-android.yml` — triggers on `mobile/**` pushes to `main`
- `app_config` table in Supabase: public-read, stores `android_min_version`

## Environment

- Root `.env` — Supabase secrets (never commit)
- `web/.env.local` — web env vars (never commit)
- `supabase/.env` — edge function secrets (never commit); see `supabase/.env.example` for required keys (`GROQ_API_KEY`, `REVENUECAT_WEBHOOK_AUTH_KEY`)
- `shared/types/supabase.ts` — auto-generated Supabase types
- iOS and Android native dirs are gitignored (generated via `expo prebuild`)
