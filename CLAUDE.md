# CLAUDE.md — ScopedIn

Task management app: mobile (React Native/Expo) + web (Next.js), monorepo.

## Quick Commands

- `npm run web:dev` — start Next.js dev server
- `npm run mobile:start` — start Expo dev server
- `npm run fix-all` — format + lint:fix all packages
- `npm test` — run all tests (vitest + jest)

## Key Versions

- Expo SDK 55 / React Native 0.83.2 / React 19
- Next.js 16 (App Router, Turbopack, async request APIs — `await cookies()`, `await params`; use `proxy.ts` not `middleware.ts`)

## Critical Supabase Rule

Local dev: write migration → `supabase db reset`. **Never `supabase db push`** (pushes to remote and will corrupt production). Edge functions deploy automatically on merge — never deploy manually.

## Agents

Project subagents in `.claude/agents/`. Proactive triggers:
- **`rls-reviewer`** — after any migration touching policies, RPCs, or auth
- **`test-writer`** — after implementing new hooks, utils, or components
- **`supabase-schema-architect`** — for schema design and migration planning

## Specs (read these)

- **Planning hub (Now / Next / doc map)** → `.claude/docs/README.md`
- Architecture & structure → `.claude/rules/architecture.md`
- Commands → `.claude/rules/commands.md`
- Mobile release flow (OTA vs native) → `.claude/docs/release-flow.md`
- Best practices & pitfalls → `.claude/rules/best-practices.md`
- React hooks (useEffect policy) → `.claude/rules/react-hooks-policy.md`
- Backlog → `.claude/docs/backlog/INDEX.md`
- Plans → `.claude/docs/plans/` (see INDEX.md for structure)
- Research → `.claude/docs/research/`

## Pre-Commit Rule

**Always run `npm run fix-all` before committing.** This runs Prettier + ESLint fix across all packages. Lint failures in CI have been a recurring issue — this prevents them.

## Code Style

- Prettier: single quotes, 100 char width, trailing commas (es5), bracket same line
- ESLint: `eslint-config-expo` (mobile), `eslint-config-next` (web)
- Imports: `@/*` → app root, `@shared/*` → `shared/`
- **No nested ternaries** — ESLint enforced; use helper functions, early returns, or `if`/`else` instead

## Auto-Update Memory (MANDATORY)

**Update memory files AS YOU GO, not at the end.** When you learn something new, update immediately.

| Trigger | Action |
|---------|--------|
| Cooper shares a fact about himself | → Update `.claude/rules/memory-profile.md` |
| Cooper states a preference | → Update `.claude/rules/memory-preferences.md` |
| A decision is made | → Update `.claude/rules/memory-decisions.md` with date |
| Meaningful work completes | → Add to `.claude/rules/memory-sessions.md` |

**Skip:** quick factual questions, trivial tasks with no new info.

**DO NOT ASK. Just update the files when you learn something.**

## Memory Files (read these every session)

- Profile → `.claude/rules/memory-profile.md`
- Preferences → `.claude/rules/memory-preferences.md`
- Decisions → `.claude/rules/memory-decisions.md`
- Sessions → `.claude/rules/memory-sessions.md`

## gstack

Use the `/browse` skill from gstack for all web browsing. Never use `mcp__claude-in-chrome__*` tools directly.

### Available gstack skills

- `/office-hours`
- `/plan-ceo-review`
- `/plan-eng-review`
- `/plan-design-review`
- `/design-consultation`
- `/review`
- `/ship`
- `/browse`
- `/qa`
- `/qa-only`
- `/design-review`
- `/setup-browser-cookies`
- `/retro`
- `/investigate`
- `/document-release`
- `/codex`
- `/careful`
- `/freeze`
- `/guard`
- `/unfreeze`
- `/gstack-upgrade`
