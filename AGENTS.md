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
- No over-engineering; no unsolicited refactors beyond what's asked; verify findings against current code before applying fixes
- Prefer .gitignore over git history rewrite for excluding files

## Learned Workspace Facts

- Monorepo: web (Next.js), mobile (Expo), shared package
- Plans live in .claude/docs/plans/; backlog in .claude/docs/backlog/
- Use `@/*` for app root and `@shared/*` for shared imports
- Prettier: single quotes, 100 char width, trailing commas (es5)
- Vitest for web; Jest for mobile; run from repo root
- iOS Simulator uses localhost for Supabase; Android emulator uses 10.0.2.2
- Supabase env: later entries override earlier ones; local dev needs local URL at top or prod vars commented
- supabase functions deploy → remote; supabase functions serve → local
- Local Supabase dev: run supabase start; Inbucket at http://localhost:54324 captures auth emails
- Update memory files (.claude/rules/memory-*.md) as you learn, not at the end
- Colocate tab/screen-specific code next to that tab/screen
- Mobile uses @logtail/browser (not @logtail/js) to avoid Node deps in React Native bundle
- EAS Update: use appVersion policy with appVersionSource remote + autoIncrement; nativeVersion not supported
