# AGENTS.md

Incremental memory from transcript mining. Plain bullets only.

## Learned User Preferences

- Do not use worktrees — use subagent-driven development in the main workspace instead
- One ticket per PR; create PR after each ticket; merge when checks pass; run tests after every ticket
- PR title = first commit message; PR description has Summary, Major updates, and Checks sections
- Always squash and merge; use `gh pr merge --squash --delete-branch`
- Mobile UI: avoid crowding; no new bottom tabs; focus on frontend design
- Keep web and mobile in sync for users who use both
- Components: presentation only; data fetching and complex state in utils; components atomic and modular
- Never merge without explicit approval — ask "Ready to merge?" at merge time
- Run `npm run fix-all` and `npm test` before creating PRs
- Short and direct responses; reference code by `file:line_number`
- No over-engineering; no unsolicited refactors beyond what's asked; verify findings against current code before applying fixes; prefer .gitignore over git history rewrite for excluding files
- Avoid nested ternaries when ESLint flags `no-nested-ternary`; use if/else blocks or small helpers instead

## Learned Workspace Facts

- Monorepo: web (Next.js), mobile (Expo), shared package
- Plans in `.claude/docs/plans/`; backlog in `.claude/docs/backlog/`; shared Pro paywall bullets in `shared/constants/proFeatures.ts` with optional web- or mobile-only lines when copy diverges
- Use `@/*` for app root and `@shared/*` for shared imports
- Prettier: single quotes, 100 char width, trailing commas (es5)
- Vitest for web; Jest for mobile; run from repo root
- iOS Simulator uses localhost for Supabase; Android emulator uses 10.0.2.2
- Supabase env: later entries override earlier ones; local dev needs local URL at top or prod vars commented
- Supabase: supabase start for local; functions serve → local, deploy → remote; Inbucket at :54324 for auth emails
- Use shared logger instead of console for logging (web and mobile); avoid raw `console` for app debugging in favor of the logger
- EAS: project root is mobile; shared code via Metro watchFolders; appVersion policy with appVersionSource remote + autoIncrement for updates; nativeVersion not supported
- Mobile uses @logtail/browser (not @logtail/js) to avoid Node deps in React Native bundle
- RevenueCat: Web Billing powers Web SDK; mobile uses EXPO_PUBLIC_REVENUECAT_IOS_KEY and EXPO_PUBLIC_REVENUECAT_ANDROID_KEY (not EXPO_PUBLIC_REVENUECAT_API_KEY); Stripe Billing syncs purchases but does not power Web SDK; do not add `react-native-purchases` as an Expo config plugin — configure Purchases at runtime (no `app.plugin.js`)
