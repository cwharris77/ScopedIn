# Refine.dev Admin Panel Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the shadcn-admin-kit/react-admin admin panel at `/admin` with a Refine.dev-powered admin using Next.js App Router pages and shadcn/ui + Tailwind CSS v4.

**Architecture:** The existing `/api/admin/[[...slug]]` catch-all proxy (which forwards to Supabase PostgREST with a service role key) is kept and reused. A custom Refine `DataProvider` speaks PostgREST format to that proxy. Each admin page is a real Next.js App Router page — no SPA takeover. A `<Refine>` provider lives in `web/app/(app)/admin/layout.tsx` and wraps all admin pages. Emails come from a new `admin_users` Postgres view that joins `auth.users` with `user_profiles`.

**Tech Stack:** Refine.dev (`@refinedev/core`, `@refinedev/nextjs-router`), Next.js 16 App Router, Tailwind CSS v4, Recharts (already installed), PostHog Query API (HogQL), Supabase service role (server-side only via existing proxy), lucide-react (already installed).

---

## Context for the Implementer

### What already exists
- `web/app/(app)/admin/page.tsx` — current admin entry point (will be replaced)
- `web/app/api/admin/[[...slug]]/route.ts` — PostgREST proxy with admin auth check (DO NOT MODIFY)
- `web/app/api/admin/stats/route.ts` — aggregate metrics (DO NOT MODIFY)
- `web/app/api/admin/status/route.ts` — admin check endpoint (DO NOT MODIFY)
- `web/components/admin/*.tsx` and `*.ts` — ALL of these will be deleted
- `web/lib/supabase/server.ts` — server Supabase client helper
- `web/hooks/useIsAdmin.ts` — client-side admin hook (keep as-is)

### What gets removed
Packages to uninstall: `shadcn-admin-kit`, `ra-supabase-core`, `react-router`, `@raphiniert/ra-data-postgrest`

### What gets added
Packages to install: `@refinedev/core`, `@refinedev/nextjs-router`
> Note: Do NOT install `@refinedev/supabase` — data access goes through the existing proxy.

### Key architectural decision: Users resource
`user_profiles` does not store email — that lives in `auth.users` (only accessible via service role). We solve this with a Postgres view `admin_users` that joins them. The view is readable via the PostgREST proxy.

### PostHog API
- Base URL: `https://us.posthog.com` (US cloud) or `https://eu.posthog.com` (EU)
- Endpoint: `POST /api/projects/{POSTHOG_PROJECT_ID}/query`
- Auth: `Authorization: Bearer {POSTHOG_PERSONAL_API_KEY}`
- Uses HogQL (SQL-like). PostHog auto-captures `$pageview` events.
- For funnel: uses `$identify` as proxy for "signed up". If you have custom events, update the query.

### New env vars needed
Add to `web/.env.local`:
```
POSTHOG_PERSONAL_API_KEY=phx_...
POSTHOG_PROJECT_ID=12345
# POSTHOG_HOST=https://us.posthog.com  (optional, defaults to us.posthog.com)
```

---

## Task 1: Uninstall old packages

**Files:**
- Modify: `web/package.json`

**Step 1: Run uninstall**

```bash
cd web && npm uninstall shadcn-admin-kit ra-supabase-core react-router @raphiniert/ra-data-postgrest
```

Expected: packages removed, `package.json` updated.

**Step 2: Install Refine packages**

```bash
npm install @refinedev/core @refinedev/nextjs-router
```

**Step 3: Verify typecheck still runs (will have errors — that's ok)**

```bash
npm run web:typecheck 2>&1 | head -30
```

Expected: TypeScript errors about missing `shadcn-admin-kit` imports in old admin files (expected — those files get deleted next).

**Step 4: Commit**

```bash
git add web/package.json web/package-lock.json
git commit -m "chore: swap shadcn-admin-kit/react-admin for refinedev"
```

---

## Task 2: Delete old admin component files

**Files:**
- Delete: `web/components/admin/AdminApp.tsx`
- Delete: `web/components/admin/AdminDashboard.tsx`
- Delete: `web/components/admin/AdminLoginPage.tsx`
- Delete: `web/components/admin/ScopedInAdminLayout.tsx`
- Delete: `web/components/admin/UserProfilesList.tsx`
- Delete: `web/components/admin/adminAuthProvider.ts`
- Delete: `web/components/admin/adminDataProvider.ts`
- Delete: `web/components/admin/AccountSection.tsx`
- Delete: `web/components/admin/GoalsSection.tsx`
- Delete: `web/components/admin/LegalSection.tsx`
- Delete: `web/components/admin/DangerZoneSection.tsx`
- Delete: `web/components/admin/SystemSection.tsx`

**Step 1: Delete all old admin files**

```bash
rm web/components/admin/AdminApp.tsx \
   web/components/admin/AdminDashboard.tsx \
   web/components/admin/AdminLoginPage.tsx \
   web/components/admin/ScopedInAdminLayout.tsx \
   web/components/admin/UserProfilesList.tsx \
   web/components/admin/adminAuthProvider.ts \
   web/components/admin/adminDataProvider.ts \
   web/components/admin/AccountSection.tsx \
   web/components/admin/GoalsSection.tsx \
   web/components/admin/LegalSection.tsx \
   web/components/admin/DangerZoneSection.tsx \
   web/components/admin/SystemSection.tsx
```

**Step 2: Replace the current admin page.tsx with a temporary redirect stub**

Replace `web/app/(app)/admin/page.tsx` entirely with:

```tsx
export default function AdminPage() {
  return <div>Admin loading...</div>;
}
```

This breaks the admin temporarily but unblocks typecheck.

**Step 3: Verify typecheck passes**

```bash
npm run web:typecheck
```

Expected: 0 errors. If there are remaining errors about deleted files, check for any other imports of those files with:
```bash
grep -r "AdminApp\|AdminDashboard\|ScopedInAdminLayout\|adminAuthProvider\|adminDataProvider" web/app web/components --include="*.ts" --include="*.tsx"
```

**Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete old react-admin admin components"
```

---

## Task 3: Create Supabase migration for admin_users view

**Files:**
- Create: `supabase/migrations/20260222210001_admin_users_view.sql`

**Step 1: Create the migration**

```sql
-- Creates a view that joins user_profiles with auth.users emails.
-- Only accessible via service role (used by the admin PostgREST proxy).
CREATE OR REPLACE VIEW admin_users AS
SELECT
  p.id,
  u.email,
  p.tier,
  p.created_at,
  (
    SELECT count(*)::int
    FROM tasks t
    WHERE t.user_id = p.id
  ) AS task_count,
  (
    SELECT count(*)::int
    FROM projects pr
    WHERE pr.user_id = p.id
  ) AS project_count
FROM user_profiles p
LEFT JOIN auth.users u ON u.id = p.id;

-- Only service role can access this view
REVOKE ALL ON admin_users FROM anon, authenticated;
GRANT SELECT ON admin_users TO service_role;
```

**Step 2: Apply locally (if running local Supabase)**

```bash
npx supabase db push
```

If you don't have local Supabase running, note this migration must be applied before the users list will work. Continue with other tasks.

**Step 3: Commit**

```bash
git add supabase/migrations/20260222210001_admin_users_view.sql
git commit -m "feat: add admin_users view joining profiles + auth emails"
```

---

## Task 4: Create the custom Refine data provider

**Files:**
- Create: `web/lib/adminDataProvider.ts`

**Step 1: Create the file**

```ts
import type { DataProvider, CrudFilter } from '@refinedev/core';

const BASE = '/api/admin';

/** Convert a Refine CrudFilter array to PostgREST query params */
function applyFilters(q: URLSearchParams, filters: CrudFilter[]) {
  for (const f of filters) {
    if (!('field' in f)) continue; // skip logical filters
    const { field, operator, value } = f;
    if (value === '' || value == null) continue;
    switch (operator) {
      case 'eq':
        q.set(field, `eq.${value}`);
        break;
      case 'contains':
        q.set(field, `ilike.*${value}*`);
        break;
      case 'gte':
        q.set(field, `gte.${value}`);
        break;
      case 'lte':
        q.set(field, `lte.${value}`);
        break;
      default:
        q.set(field, `eq.${value}`);
    }
  }
}

export const adminDataProvider: DataProvider = {
  getList: async ({ resource, pagination, sorters, filters, meta }) => {
    const { current = 1, pageSize = 20 } = pagination ?? {};
    const offset = (current - 1) * pageSize;

    const q = new URLSearchParams();
    q.set('select', meta?.select ?? '*');
    q.set('offset', String(offset));
    q.set('limit', String(pageSize));

    if (sorters?.length) {
      q.set(
        'order',
        sorters.map((s) => `${s.field}.${s.order === 'asc' ? 'asc' : 'desc'}`).join(',')
      );
    } else {
      q.set('order', 'created_at.desc');
    }

    if (filters) applyFilters(q, filters);

    const res = await fetch(`${BASE}/${resource}?${q}`, {
      headers: { Prefer: 'count=exact' },
      credentials: 'include',
    });

    if (!res.ok) throw new Error(`Admin data fetch failed: ${res.status}`);

    const data = await res.json();
    const cr = res.headers.get('Content-Range');
    const total = cr ? parseInt(cr.split('/')[1] ?? '0', 10) : data.length;

    return { data, total: isNaN(total) ? data.length : total };
  },

  getOne: async ({ resource, id, meta }) => {
    const select = meta?.select ?? '*';
    const res = await fetch(`${BASE}/${resource}?id=eq.${id}&select=${select}`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Admin get one failed: ${res.status}`);
    const data = await res.json();
    if (!data?.[0]) throw new Error('Record not found');
    return { data: data[0] };
  },

  update: async ({ resource, id, variables }) => {
    const res = await fetch(`${BASE}/${resource}?id=eq.${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(variables),
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Admin update failed: ${res.status}`);
    const data = await res.json();
    return { data: Array.isArray(data) ? data[0] : data };
  },

  getMany: async ({ resource, ids, meta }) => {
    const select = meta?.select ?? '*';
    const res = await fetch(
      `${BASE}/${resource}?id=in.(${ids.join(',')})&select=${select}`,
      { credentials: 'include' }
    );
    if (!res.ok) throw new Error(`Admin get many failed: ${res.status}`);
    const data = await res.json();
    return { data };
  },

  getApiUrl: () => BASE,

  // Unsupported — admin panel is read+edit only
  create: async () => {
    throw new Error('Create not supported in admin panel');
  },
  deleteOne: async () => {
    throw new Error('Delete not supported in admin panel');
  },
};
```

**Step 2: Typecheck**

```bash
npm run web:typecheck
```

Expected: 0 errors.

**Step 3: Commit**

```bash
git add web/lib/adminDataProvider.ts
git commit -m "feat: add custom Refine PostgREST data provider for admin"
```

---

## Task 5: Create admin layout with Refine provider + sidebar

**Files:**
- Create: `web/app/(app)/admin/layout.tsx`
- Create: `web/components/admin/AdminLayout.tsx`
- Create: `web/components/admin/AdminSidebar.tsx`

**Step 1: Create AdminSidebar.tsx**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  FolderOpen,
  Tag,
  FileTemplate,
  CalendarDays,
  Shell,
} from 'lucide-react';

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/admin/projects', label: 'Projects', icon: FolderOpen },
  { href: '/admin/tags', label: 'Tags', icon: Tag },
  { href: '/admin/templates', label: 'Templates', icon: FileTemplate },
  { href: '/admin/daily_logs', label: 'Daily Logs', icon: CalendarDays },
] as const;

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-56 shrink-0 flex-col border-r border-[--color-border] bg-[--color-background]">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2 border-b border-[--color-border] px-4">
        <Shell className="size-5 text-[--color-primary]" />
        <span className="text-sm font-semibold text-[--color-text]">ScopedIn Admin</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {NAV.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={[
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-[--color-primary]/15 text-[--color-primary]'
                  : 'text-[--color-text-muted] hover:bg-[--color-background-secondary] hover:text-[--color-text]',
              ].join(' ')}>
              <Icon className="size-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Back to app */}
      <div className="border-t border-[--color-border] p-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-[--color-text-muted] hover:text-[--color-text]">
          ← Back to app
        </Link>
      </div>
    </aside>
  );
}
```

**Step 2: Create AdminLayout.tsx**

```tsx
'use client';

import { AdminSidebar } from './AdminSidebar';

export function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[--color-background]">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
```

**Step 3: Create the Next.js admin layout with Refine provider**

Create `web/app/(app)/admin/layout.tsx`:

```tsx
'use client';

import { Refine } from '@refinedev/core';
import { useRouter, usePathname } from 'next/navigation';
import { routerProvider } from '@refinedev/nextjs-router';
import { adminDataProvider } from '@/lib/adminDataProvider';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { useEffect } from 'react';
import {
  Users,
  CheckSquare,
  FolderOpen,
  Tag,
  FileTemplate,
  CalendarDays,
} from 'lucide-react';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useIsAdmin();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAdmin) router.replace('/');
  }, [isAdmin, loading, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-sm text-[--color-text-muted]">Checking access…</p>
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <Refine
      dataProvider={adminDataProvider}
      routerProvider={routerProvider}
      resources={[
        { name: 'admin_users', list: '/admin/users', show: '/admin/users/:id', edit: '/admin/users/:id/edit', meta: { label: 'Users', icon: Users } },
        { name: 'tasks', list: '/admin/tasks', meta: { label: 'Tasks', icon: CheckSquare } },
        { name: 'projects', list: '/admin/projects', meta: { label: 'Projects', icon: FolderOpen } },
        { name: 'tags', list: '/admin/tags', meta: { label: 'Tags', icon: Tag } },
        { name: 'templates', list: '/admin/templates', meta: { label: 'Templates', icon: FileTemplate } },
        { name: 'daily_logs', list: '/admin/daily_logs', meta: { label: 'Daily Logs', icon: CalendarDays } },
      ]}
      options={{ syncWithLocation: true, warnWhenUnsavedChanges: false }}>
      <AdminLayout>{children}</AdminLayout>
    </Refine>
  );
}
```

**Step 4: Typecheck**

```bash
npm run web:typecheck
```

Expected: 0 errors.

**Step 5: Start the dev server and verify `/admin` loads without crashing**

```bash
npm run web:dev
```

Navigate to `http://localhost:3000/admin` while logged in as admin. Should see the sidebar + "Admin loading..." placeholder content.

**Step 6: Commit**

```bash
git add web/app/(app)/admin/layout.tsx web/components/admin/AdminLayout.tsx web/components/admin/AdminSidebar.tsx
git commit -m "feat: add Refine provider and admin layout with sidebar"
```

---

## Task 6: Create dashboard stat cards

**Files:**
- Create: `web/components/admin/StatCard.tsx`
- Modify: `web/app/(app)/admin/page.tsx`

**Step 1: Create StatCard component**

```tsx
export function StatCard({
  label,
  value,
  subtext,
  trend,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: { value: number; label: string };
}) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-[--color-text]">{value}</p>
      {trend != null && (
        <p
          className={[
            'mt-1 text-xs font-medium',
            trend.value >= 0 ? 'text-emerald-400' : 'text-red-400',
          ].join(' ')}>
          {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)} {trend.label}
        </p>
      )}
      {subtext != null && <p className="mt-0.5 text-xs text-[--color-text-muted]">{subtext}</p>}
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <div className="h-3 w-24 animate-pulse rounded bg-[--color-border]" />
      <div className="mt-3 h-8 w-20 animate-pulse rounded bg-[--color-border]" />
    </div>
  );
}
```

**Step 2: Replace admin page with stat card dashboard**

Replace `web/app/(app)/admin/page.tsx` entirely:

```tsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { StatCard, StatCardSkeleton } from '@/components/admin/StatCard';

type AdminMetrics = {
  userCount: number;
  taskCount: number;
  completedTaskCount: number;
  newUsers7d: number;
  newUsers30d: number;
  tierFree: number;
  tierPro: number;
  completedTasks7d: number;
  completedTasks30d: number;
  activeUsers7d: number;
  activeUsers30d: number;
  avgAccuracy: number | null;
  projectCount: number;
  tagCount: number;
};

async function fetchMetrics(): Promise<AdminMetrics> {
  const res = await fetch('/api/admin/stats', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load metrics');
  return res.json();
}

export default function AdminDashboardPage() {
  const { data: m, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn: fetchMetrics,
    staleTime: 60_000,
  });

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[--color-text]">Dashboard</h1>
          <p className="mt-0.5 text-sm text-[--color-text-muted]">ScopedIn platform overview</p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-1.5 text-sm text-[--color-text] hover:bg-[--color-background] disabled:opacity-50">
          {isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          Failed to load metrics. <button onClick={() => refetch()} className="underline">Retry</button>
        </div>
      )}

      {/* App Health */}
      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          App Health
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isPending ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard label="Total Users" value={m!.userCount} subtext={`+${m!.newUsers7d} this week`} />
              <StatCard label="Total Tasks" value={m!.taskCount} />
              <StatCard label="Active Users (7d)" value={m!.activeUsers7d} subtext="Completed ≥1 task" />
              <StatCard
                label="Completion Rate"
                value={m!.taskCount > 0 ? `${Math.round((m!.completedTaskCount / m!.taskCount) * 100)}%` : '—'}
                subtext={`${m!.completedTaskCount} completed`}
              />
            </>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Growth
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {isPending ? (
            Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard label="New Users (7d)" value={m!.newUsers7d} />
              <StatCard label="New Users (30d)" value={m!.newUsers30d} />
              <StatCard label="Free Tier" value={m!.tierFree} />
              <StatCard label="Pro Tier" value={m!.tierPro} />
            </>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
          Feature Adoption
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {isPending ? (
            Array.from({ length: 3 }).map((_, i) => <StatCardSkeleton key={i} />)
          ) : (
            <>
              <StatCard label="Projects" value={m!.projectCount} />
              <StatCard label="Tags" value={m!.tagCount} />
              <StatCard
                label="Avg Accuracy"
                value={m!.avgAccuracy != null ? `${m!.avgAccuracy}%` : '—'}
                subtext="From daily logs"
              />
            </>
          )}
        </div>
      </section>

      {/* Charts and traffic will be added in Tasks 8–12 */}
    </div>
  );
}
```

**Step 3: Verify in browser**

Navigate to `http://localhost:3000/admin`. Should see stat cards loading and populating.

**Step 4: Typecheck**

```bash
npm run web:typecheck
```

**Step 5: Commit**

```bash
git add web/components/admin/StatCard.tsx web/app/(app)/admin/page.tsx
git commit -m "feat: admin dashboard with stat cards"
```

---

## Task 7: Create chart-data API endpoint

**Files:**
- Create: `web/app/api/admin/chart-data/route.ts`

**Step 1: Create the route**

```ts
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { Database } from '@shared/types/supabase';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const adminClient = createAdminClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey
  );

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const since = thirtyDaysAgo.toISOString();

  // User signups per day (from auth.users via user_profiles created_at)
  const { data: signupRows } = await adminClient
    .from('user_profiles')
    .select('created_at')
    .gte('created_at', since);

  // Task completions per day
  const { data: completionRows } = await adminClient
    .from('tasks')
    .select('completed_at')
    .eq('status', 'completed')
    .gte('completed_at', since)
    .not('completed_at', 'is', null);

  function bucketByDay(rows: Array<{ [k: string]: string | null }>, dateField: string) {
    const map: Record<string, number> = {};
    for (const row of rows ?? []) {
      const val = row[dateField];
      if (!val) continue;
      const day = val.slice(0, 10);
      map[day] = (map[day] ?? 0) + 1;
    }
    // Fill all 30 days
    const result: Array<{ date: string; count: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = d.toISOString().slice(0, 10);
      result.push({ date: day, count: map[day] ?? 0 });
    }
    return result;
  }

  return NextResponse.json({
    userSignups: bucketByDay(signupRows ?? [], 'created_at'),
    taskCompletions: bucketByDay(completionRows ?? [], 'completed_at'),
  });
}
```

> **Note:** This assumes `tasks` has a `completed_at` timestamp column and `status` column. Check `shared/types/supabase.ts` for the exact column names. If `completed_at` doesn't exist, adjust to use `updated_at` filtered by `status = 'completed'`.

**Step 2: Check tasks table columns**

```bash
grep -A 30 '"tasks"' shared/types/supabase.ts | head -40
```

Adjust the query in the route if column names differ.

**Step 3: Test the endpoint manually**

With the dev server running:
```bash
curl -s http://localhost:3000/api/admin/chart-data \
  -H "Cookie: $(cat /tmp/admin-cookie 2>/dev/null || echo '')" | jq .
```

Expected: `{ userSignups: [...30 items], taskCompletions: [...30 items] }`

**Step 4: Commit**

```bash
git add web/app/api/admin/chart-data/route.ts
git commit -m "feat: add admin chart-data API endpoint"
```

---

## Task 8: Add charts to the dashboard

**Files:**
- Create: `web/components/admin/AdminChart.tsx`
- Modify: `web/app/(app)/admin/page.tsx`

**Step 1: Create reusable chart component**

```tsx
'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

type DataPoint = { date: string; count: number };

const AXIS_STYLE = { fill: 'var(--color-text-muted)', fontSize: 11 };
const GRID_COLOR = 'var(--color-border)';
const PRIMARY = '#087f8c';

function shortDate(iso: string) {
  const [, m, d] = iso.split('-');
  return `${parseInt(m)}/${parseInt(d)}`;
}

export function AdminLineChart({ data, label }: { data: DataPoint[]; label: string }) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={AXIS_STYLE}
            tickLine={false}
            interval={6}
          />
          <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: 'var(--color-background)',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(v) => shortDate(String(v))}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke={PRIMARY}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AdminBarChart({ data, label }: { data: DataPoint[]; label: string }) {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        {label}
      </p>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={AXIS_STYLE}
            tickLine={false}
            interval={6}
          />
          <YAxis tick={AXIS_STYLE} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: 'var(--color-background)',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              fontSize: 12,
            }}
            labelFormatter={(v) => shortDate(String(v))}
          />
          <Bar dataKey="count" fill={PRIMARY} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <div className="h-3 w-32 animate-pulse rounded bg-[--color-border]" />
      <div className="mt-4 h-40 animate-pulse rounded bg-[--color-border]" />
    </div>
  );
}
```

**Step 2: Add charts section to the dashboard page**

In `web/app/(app)/admin/page.tsx`, add this import at the top:

```tsx
import { AdminLineChart, AdminBarChart, ChartSkeleton } from '@/components/admin/AdminChart';
```

Add a `chartData` query alongside the existing metrics query:

```tsx
type ChartData = {
  userSignups: Array<{ date: string; count: number }>;
  taskCompletions: Array<{ date: string; count: number }>;
};

async function fetchChartData(): Promise<ChartData> {
  const res = await fetch('/api/admin/chart-data', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to load chart data');
  return res.json();
}

// Inside the component, add alongside the existing useQuery:
const { data: charts, isPending: chartsPending } = useQuery({
  queryKey: ['admin', 'charts'],
  queryFn: fetchChartData,
  staleTime: 60_000,
});
```

Add a new section at the bottom of the JSX (before the closing `</div>`):

```tsx
{/* Trend Charts */}
<section>
  <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
    Trends (30 days)
  </h2>
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
    {chartsPending ? (
      <>
        <ChartSkeleton />
        <ChartSkeleton />
      </>
    ) : (
      <>
        <AdminLineChart data={charts!.userSignups} label="User Signups" />
        <AdminBarChart data={charts!.taskCompletions} label="Task Completions" />
      </>
    )}
  </div>
</section>
```

**Step 3: Verify charts render in browser at `/admin`**

**Step 4: Typecheck**

```bash
npm run web:typecheck
```

**Step 5: Commit**

```bash
git add web/components/admin/AdminChart.tsx web/app/(app)/admin/page.tsx
git commit -m "feat: add trend charts to admin dashboard"
```

---

## Task 9: Create PostHog API proxy endpoint

**Files:**
- Create: `web/app/api/admin/posthog/route.ts`

> **Before starting:** Ensure `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` are set in `web/.env.local`. Get a Personal API key from PostHog → Settings → Personal API Keys. Ensure it has `query:read` scope.

**Step 1: Create the route**

```ts
import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const PH_HOST = process.env.POSTHOG_HOST ?? 'https://us.posthog.com';
const PH_PROJECT = process.env.POSTHOG_PROJECT_ID;
const PH_KEY = process.env.POSTHOG_PERSONAL_API_KEY;

async function runHogQL(query: string) {
  const res = await fetch(`${PH_HOST}/api/projects/${PH_PROJECT}/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PH_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`PostHog query failed ${res.status}: ${text}`);
  }
  return res.json();
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!PH_KEY || !PH_PROJECT) {
    return NextResponse.json({ error: 'PostHog not configured' }, { status: 503 });
  }

  const metric = request.nextUrl.searchParams.get('metric');

  try {
    if (metric === 'pageviews') {
      const result = await runHogQL(`
        SELECT toDate(timestamp) AS date, count() AS count
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
        GROUP BY date
        ORDER BY date ASC
      `);
      // result.results is an array of [date, count] rows
      const data = (result.results ?? []).map(([date, count]: [string, number]) => ({ date, count }));
      return NextResponse.json(data);
    }

    if (metric === 'visitors') {
      const result = await runHogQL(`
        SELECT toDate(timestamp) AS date, count(DISTINCT distinct_id) AS count
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
        GROUP BY date
        ORDER BY date ASC
      `);
      const data = (result.results ?? []).map(([date, count]: [string, number]) => ({ date, count }));
      return NextResponse.json(data);
    }

    if (metric === 'top-pages') {
      const result = await runHogQL(`
        SELECT properties.$pathname AS path, count() AS views
        FROM events
        WHERE event = '$pageview'
          AND timestamp >= now() - INTERVAL 30 DAY
          AND properties.$pathname IS NOT NULL
        GROUP BY path
        ORDER BY views DESC
        LIMIT 10
      `);
      const data = (result.results ?? []).map(([path, views]: [string, number]) => ({ path, views }));
      return NextResponse.json(data);
    }

    if (metric === 'funnel') {
      // Uses $identify as "signed up" proxy. Update event names if you have custom events.
      const result = await runHogQL(`
        SELECT
          countIf(event = '$pageview') AS visited,
          countIf(event = '$identify') AS signed_up,
          countIf(event = 'task_completed') AS task_completed
        FROM events
        WHERE timestamp >= now() - INTERVAL 30 DAY
      `);
      const [row] = result.results ?? [[0, 0, 0]];
      return NextResponse.json({
        steps: [
          { label: 'Visited', count: row[0] },
          { label: 'Signed Up', count: row[1] },
          { label: 'Completed Task', count: row[2] },
        ],
      });
    }

    return NextResponse.json({ error: 'Unknown metric' }, { status: 400 });
  } catch (err) {
    console.error('PostHog proxy error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
```

> **Note on funnel event names:** `$identify` fires when PostHog links anonymous + identified user (i.e., after login/signup). For a signup-specific event, you may need to emit a custom `user_signed_up` event from your auth flow. The `task_completed` event name is a guess — check your PostHog dashboard → Data Management → Events to see actual event names captured and update accordingly.

**Step 2: Test each metric**

```bash
# Test pageviews (requires dev server running and admin session)
curl -s "http://localhost:3000/api/admin/posthog?metric=pageviews" | jq '. | length'
# Expected: 30 (one per day, may be 0s)

curl -s "http://localhost:3000/api/admin/posthog?metric=top-pages" | jq '.[0]'
# Expected: { path: "/", views: 123 }
```

**Step 3: Commit**

```bash
git add web/app/api/admin/posthog/route.ts
git commit -m "feat: add PostHog HogQL proxy endpoint for admin dashboard"
```

---

## Task 10: Add traffic section to dashboard

**Files:**
- Create: `web/components/admin/TopPagesTable.tsx`
- Create: `web/components/admin/SignupFunnel.tsx`
- Modify: `web/app/(app)/admin/page.tsx`

**Step 1: Create TopPagesTable**

```tsx
export function TopPagesTable({ data }: { data: Array<{ path: string; views: number }> }) {
  const max = data[0]?.views ?? 1;
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        Top Pages (30d)
      </p>
      <div className="space-y-2">
        {data.map(({ path, views }) => (
          <div key={path} className="flex items-center gap-3">
            <span className="w-48 truncate text-xs text-[--color-text]" title={path}>
              {path}
            </span>
            <div className="flex-1 rounded-full bg-[--color-border]" style={{ height: 6 }}>
              <div
                className="rounded-full bg-[--color-primary]"
                style={{ width: `${(views / max) * 100}%`, height: 6 }}
              />
            </div>
            <span className="w-12 text-right text-xs tabular-nums text-[--color-text-muted]">
              {views.toLocaleString()}
            </span>
          </div>
        ))}
        {data.length === 0 && (
          <p className="text-xs text-[--color-text-muted]">No data yet</p>
        )}
      </div>
    </div>
  );
}
```

**Step 2: Create SignupFunnel**

```tsx
export function SignupFunnel({ steps }: { steps: Array<{ label: string; count: number }> }) {
  const max = steps[0]?.count ?? 1;
  return (
    <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
        Signup Funnel (30d)
      </p>
      <div className="space-y-3">
        {steps.map(({ label, count }, i) => {
          const pct = max > 0 ? Math.round((count / max) * 100) : 0;
          const convPct = i > 0 && steps[i - 1].count > 0
            ? Math.round((count / steps[i - 1].count) * 100)
            : null;
          return (
            <div key={label}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="text-[--color-text]">{label}</span>
                <span className="tabular-nums text-[--color-text-muted]">
                  {count.toLocaleString()}
                  {convPct != null && (
                    <span className="ml-2 text-emerald-400">({convPct}%)</span>
                  )}
                </span>
              </div>
              <div className="rounded-full bg-[--color-border]" style={{ height: 8 }}>
                <div
                  className="rounded-full bg-[--color-primary] transition-all"
                  style={{ width: `${pct}%`, height: 8 }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

**Step 3: Add traffic section to dashboard page**

In `web/app/(app)/admin/page.tsx`, add imports:

```tsx
import { TopPagesTable } from '@/components/admin/TopPagesTable';
import { SignupFunnel } from '@/components/admin/SignupFunnel';
```

Add traffic data queries inside the component (alongside existing useQuery calls):

```tsx
type TrafficPoint = { date: string; count: number };
type FunnelData = { steps: Array<{ label: string; count: number }> };

async function fetchPostHog<T>(metric: string): Promise<T> {
  const res = await fetch(`/api/admin/posthog?metric=${metric}`, { credentials: 'include' });
  if (!res.ok) throw new Error(`Failed to load ${metric}`);
  return res.json();
}

const { data: pageviews, isPending: pvPending } = useQuery({
  queryKey: ['admin', 'posthog', 'pageviews'],
  queryFn: () => fetchPostHog<TrafficPoint[]>('pageviews'),
  staleTime: 300_000,
});
const { data: visitors, isPending: visPending } = useQuery({
  queryKey: ['admin', 'posthog', 'visitors'],
  queryFn: () => fetchPostHog<TrafficPoint[]>('visitors'),
  staleTime: 300_000,
});
const { data: topPages, isPending: tpPending } = useQuery({
  queryKey: ['admin', 'posthog', 'top-pages'],
  queryFn: () => fetchPostHog<Array<{ path: string; views: number }>>('top-pages'),
  staleTime: 300_000,
});
const { data: funnel, isPending: funnelPending } = useQuery({
  queryKey: ['admin', 'posthog', 'funnel'],
  queryFn: () => fetchPostHog<FunnelData>('funnel'),
  staleTime: 300_000,
});
```

Add traffic section JSX (after the Trends section):

```tsx
{/* Traffic & Acquisition */}
<section>
  <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
    Traffic & Acquisition (30 days)
  </h2>
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
    {pvPending ? <ChartSkeleton /> : <AdminLineChart data={pageviews ?? []} label="Pageviews" />}
    {visPending ? <ChartSkeleton /> : <AdminLineChart data={visitors ?? []} label="Unique Visitors" />}
  </div>
  <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
    {tpPending ? <ChartSkeleton /> : <TopPagesTable data={topPages ?? []} />}
    {funnelPending ? <ChartSkeleton /> : <SignupFunnel steps={funnel?.steps ?? []} />}
  </div>
</section>
```

**Step 4: Typecheck + verify in browser**

```bash
npm run web:typecheck
```

Navigate to `/admin`. Traffic section should show charts (or empty state if PostHog not yet configured).

**Step 5: Commit**

```bash
git add web/components/admin/TopPagesTable.tsx web/components/admin/SignupFunnel.tsx web/app/(app)/admin/page.tsx
git commit -m "feat: add traffic and acquisition section to admin dashboard"
```

---

## Task 11: Create Users list page

**Files:**
- Create: `web/app/(app)/admin/users/page.tsx`

The resource name is `admin_users` (the view created in Task 3). Use the `useList` hook from `@refinedev/core`.

**Step 1: Create the page**

```tsx
'use client';

import { useList, useNavigation } from '@refinedev/core';
import { useState } from 'react';

type AdminUser = {
  id: string;
  email: string;
  tier: string;
  created_at: string;
  task_count: number;
  project_count: number;
};

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const { data, isLoading } = useList<AdminUser>({
    resource: 'admin_users',
    pagination: { current: page, pageSize: PAGE_SIZE },
    sorters: [{ field: 'created_at', order: 'desc' }],
    filters: [
      ...(tierFilter ? [{ field: 'tier', operator: 'eq' as const, value: tierFilter }] : []),
    ],
  });

  const { show, edit } = useNavigation();
  const users = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Client-side email search (PostgREST ilike on auth.users via view may not work — filter client-side)
  const filtered = search
    ? users.filter((u) => u.email?.toLowerCase().includes(search.toLowerCase()))
    : users;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[--color-text]">Users</h1>
          <p className="mt-0.5 text-sm text-[--color-text-muted]">{total} total</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <input
          type="search"
          placeholder="Search email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-2 text-sm text-[--color-text] placeholder:text-[--color-text-muted] focus:outline-none focus:ring-2 focus:ring-[--color-primary]"
        />
        <select
          value={tierFilter}
          onChange={(e) => { setTierFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-[--color-border] bg-[--color-background-secondary] px-3 py-2 text-sm text-[--color-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary]">
          <option value="">All tiers</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[--color-border]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[--color-border] bg-[--color-background-secondary]">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Email</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Tier</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Tasks</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Projects</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Joined</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-[--color-border]">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <td key={j} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-[--color-border]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading && filtered.map((user) => (
              <tr
                key={user.id}
                className="border-b border-[--color-border] hover:bg-[--color-background-secondary] transition-colors">
                <td className="px-4 py-3 text-[--color-text]">{user.email ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={[
                    'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                    user.tier === 'pro'
                      ? 'bg-[--color-primary]/20 text-[--color-primary]'
                      : 'bg-[--color-border] text-[--color-text-muted]',
                  ].join(' ')}>
                    {user.tier ?? 'free'}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums text-[--color-text-muted]">{user.task_count}</td>
                <td className="px-4 py-3 tabular-nums text-[--color-text-muted]">{user.project_count}</td>
                <td className="px-4 py-3 text-[--color-text-muted]">
                  {new Date(user.created_at).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => show('admin_users', user.id)}
                      className="text-xs text-[--color-primary] hover:underline">
                      View
                    </button>
                    <button
                      onClick={() => edit('admin_users', user.id)}
                      className="text-xs text-[--color-text-muted] hover:text-[--color-text]">
                      Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-sm text-[--color-text-muted]">
                  No users found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[--color-text-muted]">
          <span>
            Page {page} of {totalPages} ({total} users)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

**Step 2: Typecheck + verify in browser at `/admin/users`**

```bash
npm run web:typecheck
```

**Step 3: Commit**

```bash
git add web/app/(app)/admin/users/page.tsx
git commit -m "feat: add admin users list page with tier filter and pagination"
```

---

## Task 12: Create User show and edit pages

**Files:**
- Create: `web/app/(app)/admin/users/[id]/page.tsx`
- Create: `web/app/(app)/admin/users/[id]/edit/page.tsx`

**Step 1: Create the User show page**

Create `web/app/(app)/admin/users/[id]/page.tsx`:

```tsx
'use client';

import { useShow, useNavigation } from '@refinedev/core';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

type AdminUser = {
  id: string;
  email: string;
  tier: string;
  created_at: string;
  task_count: number;
  project_count: number;
};

export default function UserShowPage() {
  const { query } = useShow<AdminUser>({ resource: 'admin_users' });
  const { edit } = useNavigation();
  const user = query.data?.data;

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/users"
          className="flex items-center gap-1.5 text-sm text-[--color-text-muted] hover:text-[--color-text]">
          <ArrowLeft className="size-4" />
          Users
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[--color-text]">User Detail</h1>
        {user && (
          <button
            onClick={() => edit('admin_users', user.id)}
            className="rounded-lg bg-[--color-primary] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            Edit Tier
          </button>
        )}
      </div>

      {query.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-[--color-background-secondary]" />
          ))}
        </div>
      )}

      {user && (
        <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] divide-y divide-[--color-border]">
          {[
            { label: 'Email', value: user.email ?? '—' },
            {
              label: 'Tier',
              value: (
                <span className={[
                  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                  user.tier === 'pro'
                    ? 'bg-[--color-primary]/20 text-[--color-primary]'
                    : 'bg-[--color-border] text-[--color-text-muted]',
                ].join(' ')}>
                  {user.tier ?? 'free'}
                </span>
              ),
            },
            { label: 'Joined', value: new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) },
            { label: 'Tasks', value: String(user.task_count) },
            { label: 'Projects', value: String(user.project_count) },
            { label: 'User ID', value: <code className="text-xs text-[--color-text-muted]">{user.id}</code> },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between px-5 py-3.5">
              <span className="text-sm font-medium text-[--color-text-muted]">{label}</span>
              <span className="text-sm text-[--color-text]">{value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

**Step 2: Create the User edit page**

Create `web/app/(app)/admin/users/[id]/edit/page.tsx`:

```tsx
'use client';

import { useShow, useUpdate } from '@refinedev/core';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

type AdminUser = { id: string; email: string; tier: string };

export default function UserEditPage() {
  const { query } = useShow<AdminUser>({ resource: 'admin_users' });
  const { mutate: update, isLoading: saving } = useUpdate();
  const router = useRouter();
  const user = query.data?.data;

  const [tier, setTier] = useState<string>('free');
  useEffect(() => { if (user) setTier(user.tier ?? 'free'); }, [user]);

  function handleSave() {
    if (!user) return;
    // Update goes to user_profiles table (not the view)
    update(
      { resource: 'user_profiles', id: user.id, values: { tier } },
      { onSuccess: () => router.push(`/admin/users/${user.id}`) }
    );
  }

  return (
    <div className="max-w-lg space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href={user ? `/admin/users/${user.id}` : '/admin/users'}
          className="flex items-center gap-1.5 text-sm text-[--color-text-muted] hover:text-[--color-text]">
          <ArrowLeft className="size-4" />
          Back
        </Link>
      </div>

      <h1 className="text-2xl font-bold text-[--color-text]">Edit User</h1>

      {query.isLoading && (
        <div className="h-40 animate-pulse rounded-xl bg-[--color-background-secondary]" />
      )}

      {user && (
        <div className="rounded-xl border border-[--color-border] bg-[--color-background-secondary] p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">Email</p>
            <p className="mt-1 text-sm text-[--color-text]">{user.email ?? '—'}</p>
          </div>

          <div>
            <label
              htmlFor="tier-select"
              className="text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
              Tier
            </label>
            <select
              id="tier-select"
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-[--color-border] bg-[--color-background] px-3 py-2 text-sm text-[--color-text] focus:outline-none focus:ring-2 focus:ring-[--color-primary]">
              <option value="free">Free</option>
              <option value="pro">Pro</option>
            </select>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || tier === user.tier}
              className="rounded-lg bg-[--color-primary] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
            <Link
              href={`/admin/users/${user.id}`}
              className="rounded-lg border border-[--color-border] px-4 py-2 text-sm font-medium text-[--color-text] hover:bg-[--color-background]">
              Cancel
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
```

**Step 3: Typecheck**

```bash
npm run web:typecheck
```

**Step 4: Test the flow in browser**

Navigate to `/admin/users` → click "View" on a user → click "Edit Tier" → change tier → Save. Should redirect back to user detail with updated tier.

**Step 5: Commit**

```bash
git add web/app/(app)/admin/users/[id]/page.tsx web/app/(app)/admin/users/[id]/edit/page.tsx
git commit -m "feat: add user show and edit pages in admin panel"
```

---

## Task 13: Create view-only resource list pages

**Files:**
- Create: `web/app/(app)/admin/tasks/page.tsx`
- Create: `web/app/(app)/admin/projects/page.tsx`
- Create: `web/app/(app)/admin/tags/page.tsx`
- Create: `web/app/(app)/admin/templates/page.tsx`
- Create: `web/app/(app)/admin/daily_logs/page.tsx`

These are all identical in structure — a filtered, sorted table using `useList`. Use this pattern for each:

**Step 1: Create a shared ResourceTable component**

Create `web/components/admin/ResourceTable.tsx`:

```tsx
'use client';

import { useList } from '@refinedev/core';
import { useState } from 'react';

type Column = { key: string; label: string; render?: (val: unknown, row: Record<string, unknown>) => React.ReactNode };

export function ResourceTable({
  resource,
  columns,
  title,
  defaultSort = 'created_at',
}: {
  resource: string;
  columns: Column[];
  title: string;
  defaultSort?: string;
}) {
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 25;

  const { data, isLoading } = useList({
    resource,
    pagination: { current: page, pageSize: PAGE_SIZE },
    sorters: [{ field: defaultSort, order: 'desc' }],
  });

  const rows = (data?.data ?? []) as Record<string, unknown>[];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[--color-text]">{title}</h1>
        <p className="mt-0.5 text-sm text-[--color-text-muted]">{total} total</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[--color-border]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[--color-border] bg-[--color-background-secondary]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[--color-text-muted]">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-b border-[--color-border]">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-[--color-border]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading &&
              rows.map((row, i) => (
                <tr key={String(row.id ?? i)} className="border-b border-[--color-border] last:border-0 hover:bg-[--color-background-secondary]/50">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-[--color-text]">
                      {col.render
                        ? col.render(row[col.key], row)
                        : String(row[col.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            {!isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-[--color-text-muted]">
                  No records
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-[--color-text-muted]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg border border-[--color-border] px-3 py-1.5 text-xs disabled:opacity-40 hover:bg-[--color-background-secondary]">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

**Step 2: Create each resource page**

`web/app/(app)/admin/tasks/page.tsx`:
```tsx
'use client';
import { ResourceTable } from '@/components/admin/ResourceTable';

export default function TasksPage() {
  return (
    <ResourceTable
      resource="tasks"
      title="Tasks"
      columns={[
        { key: 'id', label: 'ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code> },
        { key: 'title', label: 'Title' },
        { key: 'status', label: 'Status', render: (v) => <span className="text-xs capitalize text-[--color-text-muted]">{String(v ?? '—')}</span> },
        { key: 'user_id', label: 'User ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v ?? '—').slice(0, 8)}…</code> },
        { key: 'created_at', label: 'Created', render: (v) => v ? new Date(String(v)).toLocaleDateString() : '—' },
      ]}
    />
  );
}
```

`web/app/(app)/admin/projects/page.tsx`:
```tsx
'use client';
import { ResourceTable } from '@/components/admin/ResourceTable';

export default function ProjectsPage() {
  return (
    <ResourceTable
      resource="projects"
      title="Projects"
      columns={[
        { key: 'id', label: 'ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code> },
        { key: 'name', label: 'Name' },
        { key: 'user_id', label: 'User ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v ?? '—').slice(0, 8)}…</code> },
        { key: 'created_at', label: 'Created', render: (v) => v ? new Date(String(v)).toLocaleDateString() : '—' },
      ]}
    />
  );
}
```

`web/app/(app)/admin/tags/page.tsx`:
```tsx
'use client';
import { ResourceTable } from '@/components/admin/ResourceTable';

export default function TagsPage() {
  return (
    <ResourceTable
      resource="tags"
      title="Tags"
      columns={[
        { key: 'id', label: 'ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code> },
        { key: 'name', label: 'Name' },
        { key: 'user_id', label: 'User ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v ?? '—').slice(0, 8)}…</code> },
        { key: 'created_at', label: 'Created', render: (v) => v ? new Date(String(v)).toLocaleDateString() : '—' },
      ]}
    />
  );
}
```

`web/app/(app)/admin/templates/page.tsx`:
```tsx
'use client';
import { ResourceTable } from '@/components/admin/ResourceTable';

export default function TemplatesPage() {
  return (
    <ResourceTable
      resource="templates"
      title="Templates"
      columns={[
        { key: 'id', label: 'ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code> },
        { key: 'title', label: 'Title' },
        { key: 'user_id', label: 'User ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v ?? '—').slice(0, 8)}…</code> },
        { key: 'created_at', label: 'Created', render: (v) => v ? new Date(String(v)).toLocaleDateString() : '—' },
      ]}
    />
  );
}
```

`web/app/(app)/admin/daily_logs/page.tsx`:
```tsx
'use client';
import { ResourceTable } from '@/components/admin/ResourceTable';

export default function DailyLogsPage() {
  return (
    <ResourceTable
      resource="daily_logs"
      title="Daily Logs"
      defaultSort="log_date"
      columns={[
        { key: 'id', label: 'ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v).slice(0, 8)}…</code> },
        { key: 'log_date', label: 'Date', render: (v) => v ? new Date(String(v)).toLocaleDateString() : '—' },
        { key: 'user_id', label: 'User ID', render: (v) => <code className="text-xs text-[--color-text-muted]">{String(v ?? '—').slice(0, 8)}…</code> },
        { key: 'accuracy', label: 'Accuracy', render: (v) => v != null ? `${v}%` : '—' },
      ]}
    />
  );
}
```

> **Note:** Column names (`title`, `name`, `accuracy`, `log_date`) are guesses based on the project structure. Check `shared/types/supabase.ts` for actual column names and adjust as needed.

**Step 3: Typecheck**

```bash
npm run web:typecheck
```

**Step 4: Verify each page loads in browser**

- `/admin/tasks`
- `/admin/projects`
- `/admin/tags`
- `/admin/templates`
- `/admin/daily_logs`

**Step 5: Commit**

```bash
git add web/components/admin/ResourceTable.tsx \
  web/app/(app)/admin/tasks/page.tsx \
  web/app/(app)/admin/projects/page.tsx \
  web/app/(app)/admin/tags/page.tsx \
  web/app/(app)/admin/templates/page.tsx \
  web/app/(app)/admin/daily_logs/page.tsx
git commit -m "feat: add view-only resource list pages for tasks, projects, tags, templates, daily_logs"
```

---

## Task 14: Final cleanup and verification

**Files:**
- Check: `web/package.json` (no leftover ra-* dependencies)
- Check: `web/components/admin/` (no old files remain)

**Step 1: Check for leftover ra-* imports**

```bash
grep -r "ra-core\|ra-supabase\|shadcn-admin-kit\|react-router" web/app web/components web/lib --include="*.ts" --include="*.tsx"
```

Expected: 0 results.

**Step 2: Full typecheck**

```bash
npm run web:typecheck
```

Expected: 0 errors.

**Step 3: Build check**

```bash
npm run web:build 2>&1 | tail -20
```

Expected: Build succeeds.

**Step 4: Manual smoke test**

Visit these routes as an admin user:
- `/admin` — dashboard with stat cards and charts
- `/admin/users` — user list with tier filter
- `/admin/users/{any-user-id}` — user detail
- `/admin/users/{any-user-id}/edit` — edit tier, save
- `/admin/tasks` — task list
- `/admin/projects`, `/admin/tags` — resource lists

**Step 5: Final commit**

```bash
git add -A
git commit -m "feat: complete Refine.dev admin panel with dashboard, users, resources"
```
