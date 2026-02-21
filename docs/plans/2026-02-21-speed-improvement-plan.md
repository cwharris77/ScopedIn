# Speed Improvement Plan — Real Experience Score (RES)

**Project:** scoped-in-web (https://scopedin.app)  
**Deployment:** Vercel production, Node 24.x, `iad1` region  
**Goal:** Improve Vercel Speed Insights Real Experience Score from low to Good (90+)

---

## Vercel Project Details

| Field | Value |
|-------|-------|
| Project Name | scoped-in-web |
| Production URL | https://scopedin.app |
| Deployment ID | dpl_2jX5VLhKRb3UuRkgbT54sRiRKA8E |
| Framework | Next.js |
| Node | 24.x |
| Region | iad1 (US East) |

**Note:** To view your actual RES and per-metric breakdown, go to Vercel Dashboard → scoped-in-web → Speed Insights. The RES is a weighted average of LCP, CLS, INP, FCP, FID, TBT, and TTFB.

---

## RES Metric Targets (Vercel Speed Insights)

| Metric | Target | Impact |
|--------|--------|--------|
| LCP | ≤ 2.5s | Largest content visible |
| CLS | ≤ 0.1 | Layout stability |
| INP | ≤ 200ms | Interaction responsiveness |
| FCP | ≤ 1.8s | First paint |
| FID | ≤ 100ms | First interaction |
| TBT | < 800ms | Main-thread blocking |
| TTFB | < 800ms | Server response |

---

## Current Issues Identified

### 1. Bundle size (CRITICAL — affects TBT, FCP, LCP)

- **lucide-react barrel imports:** Used in 15+ components. Per Vercel best practices, barrel imports can add 200–800ms import cost and load many unused modules.
- **recharts:** Heavy chart library on Analytics page (AccuracyTrend, PerformanceChart) — likely 100KB+ gzipped.
- **Third-party scripts in critical path:** Analytics, SpeedInsights, PostHog, Sentry load before/with hydration and compete with app JS.

### 2. Client-only rendering (CRITICAL — affects LCP, FCP)

- **Tasks page:** `TasksPageContent` with `ssr: false` — no HTML until JS runs.
- **Analytics page:** `AnalyticsContent` with `ssr: false`.
- **Sidebar:** `ssr: false` in app layout.
- Result: Blank or minimal shell until hydration + data fetch complete.

### 3. Data fetch waterfalls (HIGH)

- Auth → session → useTasks / useProjects / useTags / useTaskTags.
- Sequential Supabase calls: auth check → tasks → tags → projects → task_tags.
- No parallelization at app level; each page fetches independently.

### 4. Third-party deferral (MEDIUM)

- Vercel Analytics and SpeedInsights are not deferred; they load with the main bundle.
- PostHog initializes on mount; Sentry is initialized early.

### 5. Layout shift risk (MEDIUM)

- Dynamic content (loading → data) can cause CLS if dimensions are not reserved.
- Sidebar + main content layout may shift when data loads.

---

## Implementation Plan

### Phase 1: Quick wins (1–2 hours)

#### 1.1 Add `optimizePackageImports` for lucide-react

**File:** `web/next.config.ts`

```ts
const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-tooltip'],
  },
  // ... existing headers
};
```

**Impact:** Reduces lucide-react import cost significantly (15–70% faster dev, smaller prod bundle).

#### 1.2 Defer Vercel Analytics & Speed Insights

**File:** `web/app/layout.tsx`

Load Analytics and SpeedInsights after hydration so they don’t compete with app JS:

```tsx
import dynamic from 'next/dynamic';

const SpeedInsights = dynamic(
  () => import('@vercel/speed-insights/next').then((m) => m.SpeedInsights),
  { ssr: false }
);

const Analytics = dynamic(
  () => import('@vercel/analytics/next').then((m) => m.Analytics),
  { ssr: false }
);
```

**Impact:** Lower TBT/FCP by moving non-critical scripts out of the critical path.

#### 1.3 Add `content-visibility` for long lists

**File:** `web/app/globals.css` or component styles

For task lists and message-like content:

```css
.task-card, .message-item {
  content-visibility: auto;
  contain-intrinsic-size: 0 80px;
}
```

**Impact:** Faster initial render for off-screen items.

---

### Phase 2: Bundle & third-party optimization (2–4 hours)

#### 2.1 Dynamic import Recharts on Analytics page

**Files:** `web/components/AnalyticsContent.tsx`, `AccuracyTrend.tsx`, `PerformanceChart.tsx`

Lazy-load chart components so they don’t bloat the main bundle:

```tsx
// AnalyticsContent.tsx
const AccuracyTrend = dynamic(() => import('./AccuracyTrend').then(m => m.AccuracyTrend), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse bg-secondary rounded" />
});
const PerformanceChart = dynamic(() => import('./PerformanceChart').then(m => m.PerformanceChart), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse bg-secondary rounded" />
});
```

**Impact:** Smaller main bundle, faster FCP/LCP on non-Analytics routes.

#### 2.2 Defer PostHog initialization

**File:** `web/lib/posthog.tsx`

Initialize PostHog after hydration (e.g. in `requestIdleCallback` or after first paint):

```tsx
if (typeof window !== 'undefined' && POSTHOG_KEY) {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => posthog.init(POSTHOG_KEY, { ... }));
  } else {
    setTimeout(() => posthog.init(POSTHOG_KEY, { ... }), 0);
  }
}
```

**Impact:** Less main-thread work during initial load.

#### 2.3 Lazy-load LoggerIntegration

**File:** `web/app/layout.tsx`

Load LoggerIntegration (Sentry + PostHog registration) after children:

```tsx
const LoggerIntegration = dynamic(
  () => import('@/components/LoggerIntegration').then(m => ({ default: m.LoggerIntegration })),
  { ssr: false }
);
```

**Impact:** Defers non-critical logging setup.

---

### Phase 3: Reduce waterfalls & improve LCP (4–8 hours)

#### 3.1 Enable SSR for Tasks page shell

**Current:** `TasksPageContent` is `ssr: false`.

**Change:** Render a server shell (layout, header, empty list skeleton) and stream data. Options:

- **A)** Keep `ssr: false` but add a static skeleton in the page so LCP is the skeleton, not blank.
- **B)** Create a Server Component wrapper that fetches initial tasks server-side and passes to client; use Suspense for streaming.

**Recommendation:** Start with (A) — add a visible skeleton in the page so LCP improves without major refactors.

#### 3.2 Parallelize data fetches

**Files:** `shared/hooks/useTasks.tsx`, `useProjects`, `useTags`, `useTaskTags`

- Ensure hooks don’t block each other when session is available.
- Consider a single `useAppData` (or similar) that fetches tasks, projects, tags in parallel with `Promise.all` and provides them via context, reducing sequential waterfalls.

#### 3.3 Add skeleton for Sidebar

**File:** `web/app/(app)/layout.tsx`

Render an inline skeleton for the sidebar during SSR so layout is stable:

```tsx
// Option: render minimal static sidebar shell during SSR
export default function AppLayout({ children }) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar />
      </Suspense>
      <main className="ml-64 ...">{children}</main>
    </div>
  );
}
```

**Impact:** Reduces CLS, improves perceived load.

---

### Phase 4: Deeper optimizations (future)

- **Server Components for Analytics:** Move data fetching to RSC and stream charts; use Suspense boundaries.
- **React.cache() for server fetches:** Deduplicate auth and DB calls in Server Components.
- **Font optimization:** Consider `next/font` with `display: 'swap'` or self-hosted Geist to reduce FCP impact.
- **Edge middleware:** Ensure auth middleware is lightweight to keep TTFB low.
- **Image optimization:** Use `next/image` for any images; add explicit dimensions to avoid CLS.

---

## Verification

1. Run `npm run web:build` and check bundle sizes (`.next/analyze` or `@next/bundle-analyzer`).
2. Deploy to a preview URL and use:
   - [PageSpeed Insights](https://pagespeed.web.dev/) (scopedin.app)
   - Chrome DevTools → Lighthouse
3. Monitor Vercel Speed Insights after each phase to track RES and per-metric changes.
4. Test on slow 3G / mobile to validate real-device improvements.

---

## Priority order

1. Phase 1.1 — `optimizePackageImports` (low risk, high impact)
2. Phase 1.2 — Defer Analytics/SpeedInsights
3. Phase 1.3 — `content-visibility` for lists
4. Phase 2.1 — Dynamic import Recharts
5. Phase 2.2–2.3 — Defer PostHog and LoggerIntegration
6. Phase 3.1 — Skeleton for Tasks page
7. Phase 3.2 — Parallel data fetching
8. Phase 3.3 — Sidebar skeleton

---

## References

- [Vercel Speed Insights Metrics](https://vercel.com/docs/speed-insights/metrics)
- [Vercel React Best Practices](../.agents/skills/vercel-react-best-practices/AGENTS.md)
- [Next.js optimizePackageImports](https://vercel.com/blog/how-we-optimized-package-imports-in-next-js)
