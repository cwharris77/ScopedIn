# Admin Panel Design

> Combines super-admin (app owner) and user settings hub into one Admin area.

## Overview

One `/admin` route that serves both:

1. **User settings hub** — Consolidated area for all users: Account, Projects & Tags, Goals, Legal, Danger Zone.
2. **Super-admin** — For app owner only: System tab with user count, basic stats, app health.

## Architecture

### Route structure

- **Web:** Single route `/admin` with segment control (tabs).
- **Mobile:** Same — Admin tab replaces Settings; content includes Manage (Projects/Tags) plus Settings content.

### Segments (tabs)

| Segment      | Visible to     | Content                                                       |
|-------------|----------------|---------------------------------------------------------------|
| Account     | All            | Email, sign out                                              |
| Projects    | All            | Projects CRUD (from current Manage)                           |
| Tags        | All            | Tags CRUD (from current Manage)                              |
| Goals       | All            | Goals (from current Settings)                                |
| Legal       | All            | Privacy, Terms links                                         |
| Danger Zone | All            | Delete account                                               |
| System      | Admins only    | User count, tasks count, recent activity (optional)          |

### Admin identification

- **Mechanism:** Environment variable `ADMIN_EMAILS` (server-only, comma-separated).
- **Check:** API route `GET /api/admin/status` returns `{ isAdmin: boolean }`. Server compares `req` user email against env var.
- **UI:** System tab and sidebar “Admin” label only shown when `isAdmin` is true. Regular users never see System.

### Data for super-admin

- **Source:** Supabase service role (server-side only). New API route `GET /api/admin/stats` uses service role to query:
  - `auth.users` count (or `user_profiles` count)
  - `tasks` count
  - Optionally: recent signups (last 7 days)
- **Security:** Route checks `ADMIN_EMAILS` before returning data. Returns 403 for non-admins.

## UI structure

### Web

- Sidebar: Replace “Manage” and “Settings” with single “Admin” link → `/admin`.
- Admin page: Segmented control at top `[Account | Projects | Tags | Goals | Legal | Danger Zone]` (+ `System` if admin).
- Content area: Renders the selected segment. Reuse existing `ProjectsSection`, `TagsSection`, and Settings sections.

### Mobile

- Tabs: Replace “Manage” and “Settings” with single “Admin” tab.
- Admin screen: Same segment control, scrollable content. Reuse Projects/Tags/Goals/Account/Legal/Danger sections from current Manage and Settings.

## Backwards compatibility

- Redirect `/manage` → `/admin?segment=projects`
- Redirect `/settings` → `/admin?segment=account`
- Redirect `/projects` → `/admin?segment=projects`
- Redirect `/tags` → `/admin?segment=tags`

## Implementation scope (MVP)

**Phase 1 — User settings hub (no admin role):**

1. Create `/admin` page with segments.
2. Move Projects, Tags, Goals, Account, Legal, Danger Zone into segments.
3. Update sidebar/tabs: Admin replaces Manage + Settings.
4. Add redirects for old URLs.

**Phase 2 — Super-admin:**

5. Add `ADMIN_EMAILS` env var and `/api/admin/status` route.
6. Add `GET /api/admin/stats` (service role) returning user count, task count.
7. Add System segment (admins only) showing stats.
8. Conditionally show System tab based on `isAdmin`.

## Out of scope (future)

- Per-user management (view/edit/impersonate users).
- Detailed analytics (charts, trends).
- Feature flags or app config.
