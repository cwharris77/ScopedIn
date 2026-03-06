# Admin Panel Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a consolidated Admin area combining user settings hub (Account, Projects, Tags, Goals, Legal, Danger Zone) and super-admin System tab for app owner (user count, task count).

**Architecture:** Single `/admin` route with segment tabs. Reuse existing `ProjectsSection`, `TagsSection`, and Settings content. New API route for admin check and stats. Admin identification via `ADMIN_EMAILS` env var.

**Tech Stack:** Next.js App Router, Supabase, React Native / Expo Router

---

## Task 1: Create Admin page shell (web) with segment control

**Files:**
- Create: `web/app/(app)/admin/page.tsx`
- Modify: `web/components/Sidebar.tsx`

**Step 1: Create admin page with segment control**

Create `web/app/(app)/admin/page.tsx`:

```tsx
'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

type AdminSegment = 'account' | 'projects' | 'tags' | 'goals' | 'legal' | 'danger';

const SEGMENTS: { key: AdminSegment; label: string }[] = [
  { key: 'account', label: 'Account' },
  { key: 'projects', label: 'Projects' },
  { key: 'tags', label: 'Tags' },
  { key: 'goals', label: 'Goals' },
  { key: 'legal', label: 'Legal' },
  { key: 'danger', label: 'Danger Zone' },
];

export default function AdminPage() {
  const searchParams = useSearchParams();
  const segment = (searchParams.get('segment') as AdminSegment) || 'account';

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="pageheader mb-6">Admin</h1>
      <div className="bg-background-secondary mb-8 flex flex-wrap gap-1 rounded-xl p-1">
        {SEGMENTS.map((s) => (
          <Link
            key={s.key}
            href={`/admin?segment=${s.key}`}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              segment === s.key ? 'bg-primary text-white' : 'text-text-muted hover:text-white'
            }`}>
            {s.label}
          </Link>
        ))}
      </div>
      <div className="text-text-muted">
        Placeholder for segment: {segment}
      </div>
    </div>
  );
}
```

**Step 2: Update Sidebar to replace Manage and Settings with Admin**

In `web/components/Sidebar.tsx`, change `navItems`:

```ts
const navItems = [
  { href: '/', label: 'Tasks', icon: LayoutDashboard },
  { href: '/admin', label: 'Admin', icon: Settings },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];
```

Remove the FolderOpen import if unused. Keep Settings icon for Admin.

**Step 3: Verify**

- Run `npm run web:dev`, navigate to `/admin`, confirm segment tabs render.
- Confirm sidebar shows Admin instead of Manage and Settings.

---

## Task 2: Add redirects for /manage, /settings, /projects, /tags

**Files:**
- Create: `web/app/(app)/manage/page.tsx` (convert to redirect)
- Create: `web/app/(app)/settings/page.tsx` (convert to redirect)
- Create: `web/app/(app)/projects/page.tsx` (convert to redirect)
- Create: `web/app/(app)/tags/page.tsx` (convert to redirect)

**Step 1: Add redirect in manage page**

Replace `web/app/(app)/manage/page.tsx` content with:

```tsx
import { redirect } from 'next/navigation';

export default function ManagePage() {
  redirect('/admin?segment=projects');
}
```

**Step 2: Add redirect in settings page**

Replace `web/app/(app)/settings/page.tsx` content with:

```tsx
import { redirect } from 'next/navigation';

export default function SettingsPage() {
  redirect('/admin?segment=account');
}
```

**Step 3: Add redirect in projects page**

Replace `web/app/(app)/projects/page.tsx` content with:

```tsx
import { redirect } from 'next/navigation';

export default function ProjectsPage() {
  redirect('/admin?segment=projects');
}
```

**Step 4: Add redirect in tags page**

Replace `web/app/(app)/tags/page.tsx` content with:

```tsx
import { redirect } from 'next/navigation';

export default function TagsPage() {
  redirect('/admin?segment=tags');
}
```

**Step 5: Verify**

- Visit `/manage`, `/settings`, `/projects`, `/tags` — each should redirect to `/admin?segment=X`.

---

## Task 3: Wire Projects and Tags segments into Admin page

**Files:**
- Modify: `web/app/(app)/admin/page.tsx`
- Modify: `web/app/(app)/manage/projects-section.tsx` (ensure it works standalone)
- Modify: `web/app/(app)/manage/tags-section.tsx` (ensure it works standalone)

**Step 1: Import and render ProjectsSection and TagsSection**

Update `web/app/(app)/admin/page.tsx` to dynamically import and render based on segment:

```tsx
'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

const ProjectsSection = dynamic(
  () => import('@/app/(app)/manage/projects-section').then((m) => ({ default: m.ProjectsSection })),
  { ssr: false }
);
const TagsSection = dynamic(
  () => import('@/app/(app)/manage/tags-section').then((m) => ({ default: m.TagsSection })),
  { ssr: false }
);

type AdminSegment = 'account' | 'projects' | 'tags' | 'goals' | 'legal' | 'danger';

const SEGMENTS: { key: AdminSegment; label: string }[] = [
  { key: 'account', label: 'Account' },
  { key: 'projects', label: 'Projects' },
  { key: 'tags', label: 'Tags' },
  { key: 'goals', label: 'Goals' },
  { key: 'legal', label: 'Legal' },
  { key: 'danger', label: 'Danger Zone' },
];

export default function AdminPage() {
  const searchParams = useSearchParams();
  const segment = (searchParams.get('segment') as AdminSegment) || 'account';

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="pageheader mb-6">Admin</h1>
      <div className="bg-background-secondary mb-8 flex flex-wrap gap-1 rounded-xl p-1">
        {SEGMENTS.map((s) => (
          <Link
            key={s.key}
            href={`/admin?segment=${s.key}`}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              segment === s.key ? 'bg-primary text-white' : 'text-text-muted hover:text-white'
            }`}>
            {s.label}
          </Link>
        ))}
      </div>
      {segment === 'projects' && <ProjectsSection />}
      {segment === 'tags' && <TagsSection />}
      {segment !== 'projects' && segment !== 'tags' && (
        <div className="text-text-muted">Placeholder: {segment}</div>
      )}
    </div>
  );
}
```

**Step 2: Verify**

- `/admin?segment=projects` shows ProjectsSection.
- `/admin?segment=tags` shows TagsSection.
- Other segments show placeholder.

---

## Task 4: Extract and wire Account, Goals, Legal, Danger Zone into Admin page

**Files:**
- Create: `web/components/admin/AccountSection.tsx`
- Create: `web/components/admin/GoalsSection.tsx`
- Create: `web/components/admin/LegalSection.tsx`
- Create: `web/components/admin/DangerZoneSection.tsx`
- Modify: `web/app/(app)/admin/page.tsx`
- Modify: `web/components/SettingsContent.tsx` — extract logic or delete (after migration)

**Step 1: Extract AccountSection**

Create `web/components/admin/AccountSection.tsx`:

```tsx
'use client';

import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export function AccountSection() {
  const supabase = createClient();
  const [email, setEmail] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? '');
    });
  }, [supabase.auth]);

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Account</h2>
      <div className="flex items-center gap-3 text-text-secondary">
        <span className="text-sm">Email:</span>
        <span className="text-sm text-white">{email}</span>
      </div>
    </div>
  );
}
```

**Step 2: Extract GoalsSection**

Create `web/components/admin/GoalsSection.tsx` — copy Goals block from SettingsContent (lines 69-144) into a new component using `useGoals`.

**Step 3: Extract LegalSection**

Create `web/components/admin/LegalSection.tsx` — copy Legal block from SettingsContent (links to Privacy, Terms).

**Step 4: Extract DangerZoneSection**

Create `web/components/admin/DangerZoneSection.tsx` — copy Danger Zone block from SettingsContent (Delete Account flow).

**Step 5: Update Admin page to render all segments**

Import and render AccountSection, GoalsSection, LegalSection, DangerZoneSection for respective segments.

**Step 6: Remove old Settings page dependency**

The settings page now redirects to admin. Delete or slim `SettingsContent` if it's no longer used. (Actually redirect page uses no content — the content is now in admin segments.)

---

## Task 5: API route for admin status check

**Files:**
- Create: `web/app/api/admin/status/route.ts`

**Step 1: Create API route**

```ts
import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ isAdmin: false });
  }
  const isAdmin = ADMIN_EMAILS.includes(user.email.toLowerCase());
  return NextResponse.json({ isAdmin });
}
```

**Step 2: Add ADMIN_EMAILS to .env.example** (document only; user adds their email).

---

## Task 6: API route for admin stats (super-admin)

**Files:**
- Create: `web/app/api/admin/stats/route.ts`
- Modify: `web/app/api/admin/status/route.ts` (reuse admin check)

**Step 1: Create stats route using service role**

Use `createClient` with service role (or `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY`) to query:
- Count from `auth.users` or `user_profiles`
- Count from `tasks`

Return `{ userCount, taskCount }`. Check admin via same ADMIN_EMAILS logic; return 403 if not admin.

**Step 2: Verify**

- With ADMIN_EMAILS set to current user email, call `/api/admin/stats` — should return counts.
- Without admin email, should return 403.

---

## Task 7: Add System segment and conditional display

**Files:**
- Create: `web/components/admin/SystemSection.tsx`
- Modify: `web/app/(app)/admin/page.tsx`
- Create: `web/hooks/useIsAdmin.ts` (optional)

**Step 1: Create SystemSection**

Fetches `/api/admin/stats`, displays user count and task count in simple cards.

**Step 2: Create useIsAdmin hook**

```ts
// web/hooks/useIsAdmin.ts
export function useIsAdmin(): { isAdmin: boolean; loading: boolean } {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/admin/status')
      .then((r) => r.json())
      .then((d) => setIsAdmin(d.isAdmin))
      .finally(() => setLoading(false));
  }, []);
  return { isAdmin, loading };
}
```

**Step 3: Update Admin page**

- Use `useIsAdmin`.
- Add "System" to SEGMENTS only when `isAdmin` is true.
- Render SystemSection when segment === 'system'.

---

## Task 8: Mobile Admin consolidation

**Files:**
- Modify: `mobile/app/(tabs)/_layout.tsx`
- Create: `mobile/app/(tabs)/admin.tsx` (or rename settings to admin)
- Modify: `mobile/app/(tabs)/projects.tsx` (redirect or merge)
- Modify: `mobile/components/FloatingTabBar.tsx`

**Step 1: Consolidate tabs**

- Replace Manage (projects) tab and Settings tab with single Admin tab.
- Admin tab shows segment control: Account | Projects | Tags | Goals | Legal | Danger Zone (System for admins when we add it).
- Reuse content from current `projects.tsx` (Manage) and `settings.tsx`.

**Step 2: Update tab bar**

- Show Admin instead of Manage and Settings.
- Ensure Admin navigates to new admin screen with segments.

**Step 3: Redirect old routes if needed**

- If Manage and Settings were separate tabs, remove them and add Admin.

---

## Task 9: Run fix-all, tests, build

**Commands:**
- `npm run fix-all`
- `npm test`
- `npm run web:build`
- `npm run mobile:typecheck`

---

## Task 10: Update backlog, create PR

- Mark "Admin Panel" complete in `docs/backlog/backlog.md`
- Create branch `feat/admin-panel`
- Commit, push, open PR
