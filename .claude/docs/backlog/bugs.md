# Bug Backlog

## P0 — Critical (fix now)

_(none remaining)_

## P1 — High impact (quick wins)

_(none remaining)_

## P2 — Medium effort

- [ ] **[mobile/web] Projects have no onboarding description** — `mobile/app/(modals)/add-task.tsx`, `web/`
      Users don't understand what projects are for. Add tooltip or muted hint text. Est: 10m.

- [ ] **[mobile/web] Goals can be added multiple times (duplicate prevention)** — `mobile/`, `web/`
      Already fixed on mobile settings screen — verify web parity.

- [ ] **[web mobile] Tags popover overflows viewport on mobile web** — `web/components/TagChipPicker.tsx` or similar
      Tags dropdown pushed off-screen when multiple tags selected. Also add outline to unselected tags. Est: 30m.

- [ ] **[mobile] Calendar sidebar collapsible on mobile** — `mobile/app/(tabs)/_calendar/`
      Remove collapsible sidebar on mobile; keep web always expanded. Est: 10m.

- [ ] **[mobile/web] Fix PostHog + Sentry settings/config** — `mobile/lib/posthog.ts`, `web/lib/`
      General settings cleanup. Est: 15m.

## P3 — Bigger work

- [ ] **[mobile] Core flow: short tasks tedious to start/stop** — `mobile/`
      Queue tasks so next one auto-starts when previous completes. Est: 2h.

- [ ] **[mobile] Core problem: users forget to start task in ScopedIn** — `mobile/`
      Paused. Explore AI or UX-based solution for prompting users to log their work. Est: 90m+.

- [ ] **[web/mobile] Offline-first task storage** — design doc: `.claude/docs/plans/2026-03-08-offline-first-mobile.md`
      Implementation plan: `.claude/docs/plans/2026-03-08-offline-first-mobile-plan.md`
      Local SQLite on mobile, sync to Supabase on reconnect. Timer logic moves client-side. Web unchanged.

## Backlog / Future

- [ ] **[mobile/web] Document ingestion → task creation** — `supabase/functions/`
      Accept a list of documents, analyze them with AI, generate tasks. Est: 2.5h+.

---

## Web-specific

- [ ] **[web] Admin layout protected client-side only** — `web/app/(app)/admin/layout.tsx`
      Admin access check (`useIsAdmin`) runs client-side after hydration. There is a window where admin HTML is briefly rendered for non-admins before the redirect fires. Add a middleware or server-side check to guard the `/admin` route tree.
