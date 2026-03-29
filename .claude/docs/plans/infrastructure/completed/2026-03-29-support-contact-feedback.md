# Support, contact, and feedback (shipped)

**Status:** Shipped (March 2026). Retroactive spec — no separate pre-implementation plan file existed.

**Goal:** Let users reach support and send product feedback via **structured form submission** (stored in Postgres) on **web** and **in-app on mobile**, with **email** (mailto) as an alternate path. Avoid forcing mobile users through the system browser for the primary flow.

---

## Summary

- **Database:** `public.contact_submissions` — `kind` (`support` | `feedback`), `email`, `body`, optional `user_id`. RLS enabled; **no client policies** — inserts only via **service role** from the Next.js API route.
- **API:** `POST /api/support-submission` — validates with `shared/validation/contactSubmission.ts` (Zod), resolves user from **Supabase cookie session** or **`Authorization: Bearer <access_token>`** (native clients), inserts with service role.
- **Web:** Public routes `/contact` and `/feedback` with `SupportForm`; Help block on Settings; Sidebar links (feedback form + mailto). “Prefer email?” on the form links to `getSupportMailtoUrl`.
- **Mobile:** `SupportInAppModal` — in-app message (+ email when the account has no email), `fetch` to `getMobileSupportSubmissionUrl()` with Bearer token; “Use email app instead” for mailto. **`EXPO_PUBLIC_WEB_APP_URL`** overrides the API host for local Next dev.

---

## File map

| Area | Files |
|------|--------|
| Migration | `supabase/migrations/20260329130000_contact_submissions.sql` |
| Types | `supabase/database.types.ts` — `contact_submissions` |
| Validation | `shared/validation/contactSubmission.ts` |
| Constants | `shared/constants/support.ts` — `SUPPORT_SITE_ORIGIN`, form URLs, `getSupportSubmissionUrl`, mailto helpers |
| API | `web/app/api/support-submission/route.ts` — `getUserFromRequest()` |
| Web UI | `web/components/SupportForm.tsx`, `web/app/contact/page.tsx`, `web/app/feedback/page.tsx` |
| Web entry points | `web/components/SettingsContent.tsx` (Help), `web/components/Sidebar.tsx` |
| Mobile | `mobile/components/SupportInAppModal.tsx`, `mobile/lib/supportSubmission.ts` |
| Mobile wiring | `mobile/app/(tabs)/settings.tsx` |
| Tests | `tests/unit/shared/constants/support.test.ts`, `tests/unit/shared/validation/contactSubmission.test.ts` |

---

## Environment

| Variable | Where | Purpose |
|----------|--------|---------|
| `SUPABASE_SERVICE_ROLE_KEY` | Web (Vercel / local) | API insert into `contact_submissions` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Web | Cookie session + JWT validation for Bearer |
| `EXPO_PUBLIC_WEB_APP_URL` | Mobile (optional) | e.g. `http://192.168.x.x:3000` — API base for dev; defaults to `https://scopedin.app` |

---

## Security notes

- **RLS:** Table locked down; app users cannot read/write rows directly.
- **Bearer:** Only Supabase JWTs validated via `auth.getUser(token)`; anonymous sessions still require a contact **email** in the body when `user.email` is absent.
- **Rate limiting / spam:** Not implemented in v1; consider later (IP limits, CAPTCHA, or admin-only reads).

---

## Follow-ups (optional)

- Admin UI or Supabase dashboard queries to triage `contact_submissions`.
- Email notification to `support@scopedin.app` on insert (e.g. Resend) if you want inbox in addition to DB.
- Rate limiting on `POST /api/support-submission`.
