# CLAUDE.md — web

Next.js 16 App Router, React 19, Tailwind v4, Supabase SSR.

## Route Structure

```
app/
  (app)/           # Authenticated routes — layout.tsx handles auth redirect
    tasks/         # Main tasks page
    analytics/
    settings/
    projects/
    tags/
    manage/        # Subscription management
    admin/         # Admin panel
  auth/            # Login, signup, forgot-password
  api/             # Route handlers (webhooks, admin endpoints)
  layout.tsx       # Root layout — Toaster, PostHog, QueryProvider
```

## Supabase Clients

- **Browser components**: `import { createClient } from '@/lib/supabase/client'`
- **Server Components / Route Handlers**: `import { createClient } from '@/lib/supabase/server'`
- Never import from `@supabase/supabase-js` directly — always use the wrappers in `web/lib/supabase/`

## Component Placement

- `web/components/` — used by **two or more pages**
- `web/app/(app)/<page>/components/` — used by one page only (colocate)
- Example: task-specific modal only used in tasks → `app/(app)/tasks/components/`

## Key Patterns

- **Toasts**: `import { toast } from 'sonner'` — `toast.error()`, `toast.success()`
- **PostHog**: guarded by `IS_PRODUCTION` — no events in dev/preview
- **`useSearchParams()`**: any component using it must be wrapped in `<Suspense>` at the page level (build fails otherwise)
- **No nested ternaries in JSX** — ESLint enforced; use early returns or helper functions
- **Proxy**: `web/proxy.ts` (not `middleware.ts`) — Next.js 16; Node.js runtime only
- **Tailwind v4** — CSS-first config in `globals.css`, not `tailwind.config.js`

## Responsive Layout

Mobile-first always. Use `md:` breakpoints for layout shifts. Touch targets `min-h-11 min-w-11`. Sidebars must have a mobile fallback.

## Environment Variables

All in `web/.env.local` (never commit). Required:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_BETTERSTACK_TOKEN`
- `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`
